/// <reference types="cypress" />

/**
 * Cypress Real World App – User Settings acceptance tests
 *
 * Covers:
 *  1. Rendering of the settings form with the current user data.
 *  2. Form validation – required fields and phone number format.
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
  const username = 'testuser'; // default seeded user
  const password = Cypress.env('defaultPassword');

  beforeEach(() => {
    // Reset & seed the in‑memory DB
    cy.task('db:seed');

    // Log in via the UI (ensures XState auth flow is exercised)
    cy.login(username, password);

    // Navigate to the settings page
    cy.visit('/settings');

    // Ensure the form is rendered before each test
    cy.getBySel('user-settings-form').should('be.visible');
  });

  it('displays the current user profile in the form fields', () => {
    // All fields should be pre‑filled with the logged‑in user data
    cy.getBySel('user-settings-firstName-input')
      .should('have.attr', 'value')
      .and('not.be.empty');

    cy.getBySel('user-settings-lastName-input')
      .should('have.attr', 'value')
      .and('not.be.empty');

    cy.getBySel('user-settings-email-input')
      .should('have.attr', 'value')
      .and('match', /^[^\s@]+@[^\s@]+\.[^\s@]+$/);

    cy.getBySel('user-settings-phoneNumber-input')
      .should('have.attr', 'value')
      .and('not.be.empty');
  });

  it('shows validation errors and disables submit when required fields are empty', () => {
    // First name – required
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .blur();

    // Material‑UI helper text appears after blur
    cy.getBySelLike('user-settings-firstName-input')
      .parent()
      .find('p')
      .should('be.visible')
      .and('contain', 'Enter a first name');

    // Last name – required
    cy.getBySel('user-settings-lastName-input')
      .clear()
      .blur();

    cy.getBySelLike('user-settings-lastName-input')
      .parent()
      .find('p')
      .should('be.visible')
      .and('contain', 'Enter a last name');

    // Email – required + format
    cy.getBySel('user-settings-email-input')
      .clear()
      .type('invalid-email')
      .blur();

    cy.getBySelLike('user-settings-email-input')
      .parent()
      .find('p')
      .should('be.visible')
      .and('contain', 'Must contain a valid email address');

    // Phone – required + format
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type('123')
      .blur();

    cy.getBySelLike('user-settings-phoneNumber-input')
      .parent()
      .find('p')
      .should('be.visible')
      .and('contain', 'Phone number is not valid');

    // Submit button must be disabled while the form is invalid
    cy.getBySel('user-settings-submit')
      .should('be.disabled');
  });

  it('updates the user profile successfully', () => {
    // Stub the PATCH request that updates the user
    cy.server();
    cy.route('PATCH', '/users/*').as('updateUser');

    // Change first name and phone number to new valid values
    const newFirstName = 'Cypress';
    const newPhone = '+1 555-123-4567';

    cy.getBySel('user-settings-firstName-input')
      .clear()
      .type(newFirstName);

    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type(newPhone);

    // Submit the form
    cy.getBySel('user-settings-submit')
      .should('not.be.disabled')
      .click();

    // Verify the backend request
    cy.wait('@updateUser')
      .its('status')
      .should('eq', 204);

    // Reload the page to ensure persisted changes are reflected
    cy.reload();

    // The form should now contain the updated values
    cy.getBySel('user-settings-firstName-input')
      .should('have.value', newFirstName);

    cy.getBySel('user-settings-phoneNumber-input')
      .should('have.value', newPhone);
  });
});
