/// <reference types="cypress" />

// cypress/tests/ui/user-settings.spec.ts
// Acceptance tests for the User Settings feature

describe('User Settings', () => {
  const username = 'user1';
  const password = Cypress.env('defaultPassword');

  // Seed the database and log in before each test
  beforeEach(() => {
    cy.task('db:seed');
    cy.loginByXstate(username, password);
  });

  // Helper to get the current logged‑in user id
  const getCurrentUserId = () =>
    cy.window().then((win) => win.authService.state.context.user.id);

  it('renders the form with the current user profile values', () => {
    getCurrentUserId().then((userId) => {
      cy.database('find', 'users', { id: userId }).then((user) => {
        cy.getBySel('user-settings-form').should('be.visible');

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
  });

  it('shows validation errors when required fields are empty', () => {
    cy.getBySel('user-settings-firstName-input').clear();
    cy.getBySel('user-settings-lastName-input').clear();
    cy.getBySel('user-settings-email-input').clear();
    cy.getBySel('user-settings-phoneNumber-input').clear();

    // The submit button should be disabled
    cy.getBySel('user-settings-submit').should('be.disabled');

    // Error messages should appear
    cy.getBySel('user-settings-firstName-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Enter a first name');

    cy.getBySel('user-settings-lastName-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Enter a last name');

    cy.getBySel('user-settings-email-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Enter an email address');

    cy.getBySel('user-settings-phoneNumber-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Enter a phone number');
  });

  it('shows an error for an invalid email address', () => {
    cy.getBySel('user-settings-email-input')
      .clear()
      .type('invalid-email');

    cy.getBySel('user-settings-submit').should('be.disabled');

    cy.getBySel('user-settings-email-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Must contain a valid email address');
  });

  it('shows an error for an invalid phone number', () => {
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type('123');

    cy.getBySel('user-settings-submit').should('be.disabled');

    cy.getBySel('user-settings-phoneNumber-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Phone number is not valid');
  });

  it('updates the user profile successfully', () => {
    const newFirstName = 'UpdatedFirst';
    const newLastName = 'UpdatedLast';
    const newEmail = 'updated@example.com';
    const newPhone = '+1 (555) 123-4567';

    cy.getBySel('user-settings-firstName-input')
      .clear()
      .type(newFirstName);
    cy.getBySel('user-settings-lastName-input')
      .clear()
      .type(newLastName);
    cy.getBySel('user-settings-email-input')
      .clear()
      .type(newEmail);
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type(newPhone);

    // The submit button should now be enabled
    cy.getBySel('user-settings-submit').should('not.be.disabled');

    // Submit the form
    cy.getBySel('user-settings-submit').click();

    // Wait for the XState transition to complete
    cy.wait(500);

    // Verify that the UI shows the updated values
    cy.getBySel('user-settings-firstName-input')
      .should('have.value', newFirstName);
    cy.getBySel('user-settings-lastName-input')
      .should('have.value', newLastName);
    cy.getBySel('user-settings-email-input')
      .should('have.value', newEmail);
    cy.getBySel('user-settings-phoneNumber-input')
      .should('have.value', newPhone);

    // Verify that the backend has been updated
    getCurrentUserId().then((userId) => {
      cy.database('find', 'users', { id: userId }).then((user) => {
        expect(user.firstName).to.eq(newFirstName);
        expect(user.lastName).to.eq(newLastName);
        expect(user.email).to.eq(newEmail);
        expect(user.phoneNumber).to.eq(newPhone);
      });
    });
  });
});
