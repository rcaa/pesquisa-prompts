/// <reference types="cypress" />

/**
 * Cypress Real World App – User Settings Acceptance Tests
 *
 * Covers:
 *  1. Rendering of the user settings form with pre‑filled data.
 *  2. Form validation – required fields and submit button state.
 *  3. Successful profile update via the PATCH /users/:userId endpoint.
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *   - cy.login()
 *   - cy.getBySel()
 *   - cy.getBySelLike()
 *
 * Cypress version: 5.4.0
 */

describe('User Settings', () => {
  const username = 'testuser';
  const newFirstName = 'Cypress';

  beforeEach(() => {
    // Reset & seed the test database
    cy.task('db:seed');

    // Log in via UI (ensures auth service state is populated)
    cy.login(username, Cypress.env('defaultPassword'));

    // Intercept the PATCH request that updates the user profile
    cy.server();
    cy.route('PATCH', '/users/*').as('updateUser');

    // Navigate to the settings page
    cy.visit('/settings');
  });

  it('renders the user settings form with the current profile data', () => {
    // Verify that the form is present
    cy.getBySel('user-settings-form').should('be.visible');

    // All fields should be pre‑filled with the current user data
    cy.getBySel('user-settings-firstName-input')
      .should('have.value')
      .and('not.be.empty');

    cy.getBySel('user-settings-lastName-input')
      .should('have.value')
      .and('not.be.empty');

    cy.getBySel('user-settings-email-input')
      .should('have.value')
      .and('match', /^[^\s@]+@[^\s@]+\.[^\s@]+$/);

    cy.getBySel('user-settings-phoneNumber-input')
      .should('have.value')
      .and('not.be.empty');
  });

  it('disables the submit button when required fields are empty', () => {
    // Clear a required field (first name) and trigger validation
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .blur();

    // The submit button should be disabled because the form is invalid
    cy.getBySel('user-settings-submit')
      .should('be.disabled');

    // Optionally, verify that the input shows an error state
    cy.getBySel('user-settings-firstName-input')
      .should('have.attr', 'aria-invalid', 'true');
  });

  it('updates the user profile successfully', () => {
    // Change the first name field
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .type(newFirstName);

    // Submit the form
    cy.getBySel('user-settings-submit')
      .should('not.be.disabled')
      .click();

    // Wait for the PATCH request and assert a successful response
    cy.wait('@updateUser')
      .its('status')
      .should('eq', 204);

    // Verify that the UI reflects the updated name (e.g., in the sidenav)
    cy.getBySel('sidenav-username')
      .should('contain', newFirstName);
  });
});
