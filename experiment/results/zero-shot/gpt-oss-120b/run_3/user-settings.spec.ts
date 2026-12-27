/// <reference types="cypress" />

/**
 * Cypress Real World App – User Settings Acceptance Tests
 *
 * This suite validates:
 *  • The settings form renders with the current user's data.
 *  • Form field validation (required, email format, phone format).
 *  • Successful profile update via the PATCH /users/:userId endpoint.
 *
 * The tests rely on the custom commands defined in `cypress/support/commands.ts`
 * and the database task helpers from `cypress/plugins/index.ts`.
 */

describe('User Settings', () => {
  const username = 'testuser'; // default seeded user
  const password = Cypress.env('defaultPassword');

  // Seed the DB once for the whole suite
  before(() => {
    cy.task('db:seed');
  });

  // Log in before each test and navigate to the settings page
  beforeEach(() => {
    // UI login ensures the auth token is stored correctly for the app
    cy.login(username, password);
    cy.visit('/settings');
    // Wait for the user profile to be loaded (the form appears)
    cy.getBySel('user-settings-form').should('be.visible');
  });

  /**
   * Helper to fetch the seeded user from the in‑memory DB.
   * The returned object matches the `User` model used by the app.
   */
  const getSeededUser = (): Cypress.Chainable<any> => {
    return cy
      .database('find', 'users', { username })
      .then((users) => {
        // `find` returns an array; pick the first match
        const user = Array.isArray(users) ? users[0] : users;
        expect(user).to.have.property('id');
        return user;
      });
  };

  it('renders the user settings form with pre‑filled data', () => {
    getSeededUser().then((user) => {
      cy.getBySel('user-settings-firstName-input')
        .should('have.value', user.firstName);
      cy.getBySel('user-settings-lastName-input')
        .should('have.value', user.lastName);
      cy.getBySel('user-settings-email-input')
        .should('have.value', user.email);
      cy.getBySel('user-settings-phoneNumber-input')
        .should('have.value', user.phoneNumber);
      // defaultPrivacyLevel is a select (Material‑UI) – verify the displayed value
      cy.getBySel('user-settings-form')
        .find('select')
        .should('contain', user.defaultPrivacyLevel);
    });
  });

  it('prevents submission when required fields are empty', () => {
    // First name required
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .blur();
    cy.getBySel('user-settings-submit')
      .should('be.disabled');

    // Restore first name, then clear last name
    cy.getBySel('user-settings-firstName-input')
      .type('John')
      .blur();
    cy.getBySel('user-settings-lastName-input')
      .clear()
      .blur();
    cy.getBySel('user-settings-submit')
      .should('be.disabled');
  });

  it('validates email format', () => {
    cy.getBySel('user-settings-email-input')
      .clear()
      .type('invalid-email')
      .blur();

    cy.getBySel('user-settings-submit')
      .should('be.disabled');

    // Correct the email to ensure the button becomes enabled again
    cy.getBySel('user-settings-email-input')
      .clear()
      .type('valid@example.com')
      .blur();

    // All other fields are still valid – button should be enabled
    cy.getBySel('user-settings-submit')
      .should('not.be.disabled');
  });

  it('validates phone number format', () => {
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type('abc')
      .blur();

    cy.getBySel('user-settings-submit')
      .should('be.disabled');

    // Fix the phone number
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type('+1 555-123-4567')
      .blur();

    cy.getBySel('user-settings-submit')
      .should('not.be.disabled');
  });

  it('updates the user profile successfully', () => {
    getSeededUser().then((user) => {
      const newFirstName = `${user.firstName}_updated`;

      // Intercept the PATCH request that updates the user
      cy.intercept('PATCH', `${Cypress.env('apiUrl')}/users/${user.id}`).as('updateUser');

      // Change the first name
      cy.getBySel('user-settings-firstName-input')
        .clear()
        .type(newFirstName);

      // Submit the form
      cy.getBySel('user-settings-submit')
        .should('not.be.disabled')
        .click();

      // Verify the request succeeded
      cy.wait('@updateUser').its('response.statusCode').should('eq', 204);

      // Reload the page to ensure the UI reflects the persisted change
      cy.reload();

      // The form should now show the updated first name
      cy.getBySel('user-settings-firstName-input')
        .should('have.value', newFirstName);
    });
  });
});
