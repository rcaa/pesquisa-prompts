/// <reference types="cypress" />

/**
 * Cypress Real World App – User Settings Acceptance Tests
 *
 * This suite validates the core user‑settings workflow:
 *   • Rendering the settings form with the current user data
 *   • Form field validation (required, email, phone)
 *   • Successful profile update via the PATCH /users/:userId endpoint
 *
 * The tests rely on the custom commands defined in `cypress/support/commands.ts`
 * (loginByXstate, getBySel, getBySelLike) and the database helper tasks
 * (`db:seed`, `find:database`) provided by the plugins file.
 */

describe('User Settings', () => {
  const username = 'testuser1'; // default seeded user in the test data set
  const password = Cypress.env('defaultPassword'); // comes from .env via plugins

  // Seed the DB once for the whole spec
  before(() => {
    cy.task('db:seed');
  });

  // Log in before each test and navigate to the settings page
  beforeEach(() => {
    // Authenticate via the XState login command (keeps the app state consistent)
    cy.loginByXstate(username, password);
    // The settings route in the Real‑World App is `/settings`
    cy.visit('/settings');
    // Ensure the form is rendered before proceeding
    cy.getBySel('user-settings-form').should('be.visible');
  });

  /**
   * Helper – fetch the seeded user record from the in‑memory DB.
   * Returns a Cypress chainable that resolves to the user object.
   */
  const getSeededUser = () => {
    return cy
      .task('find:database', {
        entity: 'users',
        query: { username },
      })
      .then((users: any[]) => {
        // The task returns an array of matching results
        expect(users).to.have.length(1);
        return users[0];
      });
  };

  it('renders the settings form pre‑filled with the current user data', () => {
    // Grab the user from the DB to compare against the UI values
    getSeededUser().then((user) => {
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

  it('disables the submit button when required fields are empty', () => {
    // Clear first name – Formik will mark the form invalid
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .blur();

    // The submit button should be disabled because the form is invalid
    cy.getBySel('user-settings-submit')
      .should('be.disabled');

    // Verify the helper text appears for the required field
    cy.getBySel('user-settings-firstName-input')
      .parents('div')
      .find('.MuiFormHelperText-root')
      .should('contain', 'Enter a first name');
  });

  it('shows validation error for an invalid email address', () => {
    cy.getBySel('user-settings-email-input')
      .clear()
      .type('not-an-email')
      .blur();

    cy.getBySel('user-settings-submit')
      .should('be.disabled');

    cy.getBySel('user-settings-email-input')
      .parents('div')
      .find('.MuiFormHelperText-root')
      .should('contain', 'Must contain a valid email address');
  });

  it('shows validation error for an invalid phone number', () => {
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type('12345')
      .blur();

    cy.getBySel('user-settings-submit')
      .should('be.disabled');

    cy.getBySel('user-settings-phoneNumber-input')
      .parents('div')
      .find('.MuiFormHelperText-root')
      .should('contain', 'Phone number is not valid');
  });

  it('updates the user profile successfully', () => {
    // New values for the update
    const newFirstName = 'Cypress';
    const newLastName = 'Tester';

    // Intercept the PATCH request that updates the user
    cy.intercept('PATCH', '/users/*').as('updateUser');

    // Change first name and last name
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .type(newFirstName);
    cy.getBySel('user-settings-lastName-input')
      .clear()
      .type(newLastName);

    // Submit the form
    cy.getBySel('user-settings-submit')
      .should('not.be.disabled')
      .click();

    // Wait for the PATCH request and assert a successful response (204 No Content)
    cy.wait('@updateUser').its('response.statusCode').should('eq', 204);

    // Verify that the UI reflects the new values without a full page reload
    cy.getBySel('user-settings-firstName-input')
      .should('have.value', newFirstName);
    cy.getBySel('user-settings-lastName-input')
      .should('have.value', newLastName);

    // Optional – double‑check the DB was updated
    cy.task('find:database', {
      entity: 'users',
      query: { username },
    }).then((users: any[]) => {
      const updatedUser = users[0];
      expect(updatedUser.firstName).to.eq(newFirstName);
      expect(updatedUser.lastName).to.eq(newLastName);
    });
  });
});
