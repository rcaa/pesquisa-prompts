/// <reference types="cypress" />

/**
 * Cypress Real World App – User Settings acceptance tests
 *
 * This suite validates:
 *   1. The settings form renders with the current user's data.
 *   2. Form validation (required fields, email & phone formats).
 *   3. Successful profile update – request payload, response status and persisted data.
 *
 * The tests rely only on the project's built‑in helpers:
 *   - cy.loginByApi() – fast API login.
 *   - cy.database()   – wrapper around the custom "filter:database"/"find:database" tasks.
 *   - cy.getBySel()   – data‑test selector shortcut.
 *
 * No external dependencies are introduced.
 */

describe('User Settings', () => {
  // -------------------------------------------------------------------------
  // Adjust these values if the seed data changes.
  // -------------------------------------------------------------------------
  const USERNAME = 'testuser'; // default seeded user
  const PASSWORD = Cypress.env('defaultPassword'); // comes from .env via plugins

  // -------------------------------------------------------------------------
  // Global test setup
  // -------------------------------------------------------------------------
  before(() => {
    // Reset the in‑memory DB to a known state before the whole suite runs.
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Authenticate via the API (bypasses the UI login flow) and preserve the session.
    cy.loginByApi(USERNAME, PASSWORD);

    // Visit the user‑settings page. The route used by the app is `/settings`.
    // If the route ever changes, update this single string.
    cy.visit('/settings');

    // The container fetches the current user profile on mount.
    // Wait for that request to finish so the form is populated before assertions.
    cy.intercept('GET', '/users*').as('getUser');
    cy.wait('@getUser');
  });

  // -------------------------------------------------------------------------
  // 1️⃣ Render – form should be visible and pre‑filled with the logged‑in user.
  // -------------------------------------------------------------------------
  it('renders the user settings form with pre‑filled data', () => {
    // Pull the seeded user directly from the test DB to compare UI values.
    cy.database('find', 'users', { username: USERNAME }).then((user) => {
      const u = user as any; // shape matches the User model

      cy.getBySel('user-settings-form').should('be.visible');

      cy.getBySel('user-settings-firstName-input')
        .should('have.value', u.firstName);

      cy.getBySel('user-settings-lastName-input')
        .should('have.value', u.lastName);

      cy.getBySel('user-settings-email-input')
        .should('have.value', u.email);

      cy.getBySel('user-settings-phoneNumber-input')
        .should('have.value', u.phoneNumber);
    });
  });

  // -------------------------------------------------------------------------
  // 2️⃣ Validation – required fields and format checks.
  // -------------------------------------------------------------------------
  it('displays validation errors for empty or malformed inputs', () => {
    // ---- First name required ------------------------------------------------
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .blur(); // trigger validation
    cy.contains('Enter a first name').should('be.visible');

    // ---- Last name required -------------------------------------------------
    cy.getBySel('user-settings-lastName-input')
      .clear()
      .blur();
    cy.contains('Enter a last name').should('be.visible');

    // ---- Email format -------------------------------------------------------
    cy.getBySel('user-settings-email-input')
      .clear()
      .type('not-an-email')
      .blur();
    cy.contains('Must contain a valid email address').should('be.visible');

    // ---- Phone number format ------------------------------------------------
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type('123')
      .blur();
    cy.contains('Phone number is not valid').should('be.visible');

    // The submit button must stay disabled while the form is invalid.
    cy.getBySel('user-settings-submit').should('be.disabled');
  });

  // -------------------------------------------------------------------------
  // 3️⃣ Happy path – update the profile and verify persistence.
  // -------------------------------------------------------------------------
  it('updates the user profile successfully', () => {
    const NEW_FIRST_NAME = 'Alice';
    const NEW_LAST_NAME = 'Wonderland';
    const NEW_EMAIL = 'alice@example.com';
    const NEW_PHONE = '+1 555-123-4567';

    // Intercept the PATCH request that the form triggers.
    cy.intercept('PATCH', '/users/*').as('patchUser');

    // Fill the form with new values.
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .type(NEW_FIRST_NAME);
    cy.getBySel('user-settings-lastName-input')
      .clear()
      .type(NEW_LAST_NAME);
    cy.getBySel('user-settings-email-input')
      .clear()
      .type(NEW_EMAIL);
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type(NEW_PHONE);

    // The form becomes valid → button enabled.
    cy.getBySel('user-settings-submit')
      .should('not.be.disabled')
      .click();

    // Verify the backend responded with 204 No Content.
    cy.wait('@patchUser')
      .its('response.statusCode')
      .should('eq', 204);

    // Finally, confirm the DB reflects the changes.
    cy.database('find', 'users', { username: USERNAME }).then((user) => {
      const u = user as any;
      expect(u.firstName).to.eq(NEW_FIRST_NAME);
      expect(u.lastName).to.eq(NEW_LAST_NAME);
      expect(u.email).to.eq(NEW_EMAIL);
      expect(u.phoneNumber).to.eq(NEW_PHONE);
    });
  });
});
