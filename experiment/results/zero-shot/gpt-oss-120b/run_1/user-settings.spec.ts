/// <reference types="cypress" />

/**
 * Cypress Real World App – User Settings Acceptance Tests
 *
 * This spec validates the core user‑settings workflow:
 *   • Rendering of the settings form with pre‑filled user data
 *   • Form field validation (required fields & format)
 *   • Successful profile update via the PATCH /users/:userId endpoint
 *
 * The test suite uses the custom commands defined in
 * `cypress/support/commands.ts` (loginByXstate, getBySel, etc.).
 */

describe('User Settings', () => {
  const username = 'testuser'; // default seeded user
  const newProfile = {
    firstName: 'Alice',
    lastName: 'Wonderland',
    email: 'alice.wonderland@example.com',
    phoneNumber: '+1 555-123-4567',
  };

  // Seed the DB once for the whole suite
  before(() => {
    cy.task('db:seed');
  });

  // Log in before each test and navigate to the settings page
  beforeEach(() => {
    cy.loginByXstate(username);
    cy.visit('/settings');
    // Ensure the settings container has loaded
    cy.getBySel('user-settings-form').should('be.visible');
  });

  it('renders the user settings form with pre‑filled values', () => {
    // All inputs should have a non‑empty value (coming from the logged‑in user)
    cy.getBySel('user-settings-firstName-input')
      .should('have.attr', 'value')
      .and('not.be.empty');

    cy.getBySel('user-settings-lastName-input')
      .should('have.attr', 'value')
      .and('not.be.empty');

    cy.getBySel('user-settings-email-input')
      .should('have.attr', 'value')
      .and('not.be.empty');

    cy.getBySel('user-settings-phoneNumber-input')
      .should('have.attr', 'value')
      .and('not.be.empty');
  });

  it('shows validation errors for required fields and invalid formats', () => {
    // First name – required
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .blur();
    cy.contains('Enter a first name')
      .should('be.visible');

    // Last name – required
    cy.getBySel('user-settings-lastName-input')
      .clear()
      .blur();
    cy.contains('Enter a last name')
      .should('be.visible');

    // Email – required + format
    cy.getBySel('user-settings-email-input')
      .clear()
      .blur();
    cy.contains('Enter an email address')
      .should('be.visible');

    cy.getBySel('user-settings-email-input')
      .type('invalid-email')
      .blur();
    cy.contains('Must contain a valid email address')
      .should('be.visible');

    // Phone – required + format
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .blur();
    cy.contains('Enter a phone number')
      .should('be.visible');

    cy.getBySel('user-settings-phoneNumber-input')
      .type('123')
      .blur();
    cy.contains('Phone number is not valid')
      .should('be.visible');
  });

  it('updates the user profile successfully', () => {
    // Intercept the PATCH request that updates the user
    cy.intercept('PATCH', '/users/*').as('patchUser');

    // Fill in new values
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .type(newProfile.firstName);
    cy.getBySel('user-settings-lastName-input')
      .clear()
      .type(newProfile.lastName);
    cy.getBySel('user-settings-email-input')
      .clear()
      .type(newProfile.email);
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type(newProfile.phoneNumber);

    // Submit the form
    cy.getBySel('user-settings-submit').click();

    // Verify the PATCH request payload
    cy.wait('@patchUser').its('request.body').should((body) => {
      expect(body).to.include({
        firstName: newProfile.firstName,
        lastName: newProfile.lastName,
        email: newProfile.email,
        phoneNumber: newProfile.phoneNumber,
      });
    });

    // The request should respond with 204 No Content
    cy.wait('@patchUser').its('response.statusCode').should('eq', 204);

    // After a successful update the form should reflect the new values
    cy.getBySel('user-settings-firstName-input')
      .should('have.value', newProfile.firstName);
    cy.getBySel('user-settings-lastName-input')
      .should('have.value', newProfile.lastName);
    cy.getBySel('user-settings-email-input')
      .should('have.value', newProfile.email);
    cy.getBySel('user-settings-phoneNumber-input')
      .should('have.value', newProfile.phoneNumber);

    // Optional: verify that the sidenav now shows the updated name
    cy.getBySel('sidenav-username')
      .should('contain', `${newProfile.firstName} ${newProfile.lastName}`);
  });
});
