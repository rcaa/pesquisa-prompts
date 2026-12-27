/// <reference types="cypress" />

/**
 * Cypress Real World App – User Settings acceptance tests
 *
 * The tests cover:
 *   1. Rendering of the User Settings page with the current user data.
 *   2. Form validation (required fields, email format, phone format).
 *   3. Successful update of a user profile.
 *
 * The suite uses the custom commands defined in `cypress/support/commands.ts`
 * (login, getBySel, database) and the API test‑data seeding task.
 */

describe('User Settings', () => {
  // -------------------------------------------------------------------------
  // Global test data preparation
  // -------------------------------------------------------------------------
  before(() => {
    // Reset the DB to a known state before the whole suite runs.
    cy.task('db:seed');
  });

  // -------------------------------------------------------------------------
  // Per‑test setup: log in and navigate to the settings page
  // -------------------------------------------------------------------------
  beforeEach(() => {
    // The default seeded user is `testuser`. The password is stored in the
    // Cypress env variable `defaultPassword` (populated from .env by the plugin).
    const username = 'testuser';
    const password = Cypress.env('defaultPassword');

    // Log in via the UI – this also sets the session cookie that the app uses.
    cy.login(username, password);

    // After a successful login the app lands on the dashboard.  The settings
    // page is reachable at `/settings`.  Visiting directly works for both
    // desktop and mobile viewports.
    cy.visit('/settings');
  });

  // -------------------------------------------------------------------------
  // Helper to fetch the currently logged‑in user from the in‑memory DB.
  // -------------------------------------------------------------------------
  const getCurrentUser = (): Cypress.Chainable<any> => {
    return cy
      .database('find:database', {
        entity: 'users',
        query: { username: 'testuser' },
      })
      .then((users) => {
        // `find:database` returns the first matching record.
        return users;
      });
  };

  // -------------------------------------------------------------------------
  // 1️⃣  Verify that the form is rendered with the user’s existing data.
  // -------------------------------------------------------------------------
  it('renders the user settings form with pre‑filled values', () => {
    // Grab the user from the DB so we can compare UI values.
    getCurrentUser().then((user) => {
      cy.getBySel('user-settings-firstName-input')
        .should('have.value', user.firstName);

      cy.getBySel('user-settings-lastName-input')
        .should('have.value', user.lastName);

      cy.getBySel('user-settings-email-input')
        .should('have.value', user.email);

      cy.getBySel('user-settings-phoneNumber-input')
        .should('have.value', user.phoneNumber);
    });
  });

  // -------------------------------------------------------------------------
  // 2️⃣  Form validation – required fields.
  // -------------------------------------------------------------------------
  it('shows validation errors when required fields are empty', () => {
    // Clear each required field.
    cy.getBySel('user-settings-firstName-input').clear();
    cy.getBySel('user-settings-lastName-input').clear();
    cy.getBySel('user-settings-email-input').clear();
    cy.getBySel('user-settings-phoneNumber-input').clear();

    // The submit button should be disabled because the form is invalid.
    cy.getBySel('user-settings-submit')
      .should('be.disabled');

    // Helper text elements are rendered by Material‑UI with the class
    // `.MuiFormHelperText-root`.  Verify that each field shows its required
    // message.
    cy.get('[data-test="user-settings-firstName-input"]')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Enter a first name');

    cy.get('[data-test="user-settings-lastName-input"]')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Enter a last name');

    cy.get('[data-test="user-settings-email-input"]')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Enter an email address');

    cy.get('[data-test="user-settings-phoneNumber-input"]')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Enter a phone number');
  });

  // -------------------------------------------------------------------------
  // 3️⃣  Email format validation.
  // -------------------------------------------------------------------------
  it('validates email format', () => {
    cy.getBySel('user-settings-email-input')
      .clear()
      .type('invalid-email');

    // Blur the field to trigger validation.
    cy.getBySel('user-settings-email-input').blur();

    cy.get('[data-test="user-settings-email-input"]')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Must contain a valid email address');

    // The submit button must stay disabled.
    cy.getBySel('user-settings-submit')
      .should('be.disabled');
  });

  // -------------------------------------------------------------------------
  // 4️⃣  Phone number format validation.
  // -------------------------------------------------------------------------
  it('validates phone number format', () => {
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type('123'); // too short / invalid

    // Blur to trigger validation.
    cy.getBySel('user-settings-phoneNumber-input').blur();

    cy.get('[data-test="user-settings-phoneNumber-input"]')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Phone number is not valid');

    cy.getBySel('user-settings-submit')
      .should('be.disabled');
  });

  // -------------------------------------------------------------------------
  // 5️⃣  Successful profile update.
  // -------------------------------------------------------------------------
  it('updates the user profile successfully', () => {
    // Intercept the PATCH request that the form sends.
    cy.server();
    cy.route('PATCH', '/users/*').as('updateUser');

    // Change the first name (the other fields stay unchanged).
    const newFirstName = 'Cypress';
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .type(newFirstName);

    // The submit button should become enabled because the form is now valid.
    cy.getBySel('user-settings-submit')
      .should('not.be.disabled')
      .click();

    // Wait for the backend request and assert a 204 No Content response.
    cy.wait('@updateUser')
      .its('status')
      .should('eq', 204);

    // Verify that the UI reflects the updated name.
    // The side navigation shows the logged‑in user’s name in a data‑test
    // attribute `sidenav-username`.
    cy.getBySel('sidenav-username')
      .should('contain', newFirstName);

    // Optionally, reload the page to ensure persisted data.
    cy.reload();
    cy.getBySel('user-settings-firstName-input')
      .should('have.value', newFirstName);
  });
});
