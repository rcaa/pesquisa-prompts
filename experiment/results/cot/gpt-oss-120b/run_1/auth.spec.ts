/// <reference types="cypress" />

/**
 * Cypress Real World App – Authentication UI tests
 *
 * Covers:
 *  • Sign‑up flow (UI)
 *  • Sign‑in flow (UI)
 *  • Form validation (sign‑in)
 *  • Wrong credentials error handling
 *  • “Remember me” session persistence
 *  • Logout via XState service
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`
 * and the database‑seed task defined in `cypress/plugins/index.ts`.
 */

import { faker } from '@faker-js/faker';

describe('Authentication', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword');

  /**
   * Reset the in‑memory DB before the whole suite runs.
   * The `db:seed` task clears all data and re‑populates the seed set.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Ensure each test starts from a clean state (no logged‑in user).
   * The `logoutByXstate` command clears the session on the server side.
   */
  beforeEach(() => {
    cy.logoutByXstate();
  });

  /**
   * Helper to generate a fresh user payload for sign‑up tests.
   */
  const generateUser = () => ({
    firstName: faker.name.firstName(),
    lastName: faker.name.lastName(),
    username: `cypress_${Date.now()}`,
    password: defaultPassword,
  });

  context('Sign‑up', () => {
    it('allows a new user to register and logs them in automatically', () => {
      const newUser = generateUser();

      // Visit the sign‑up page directly
      cy.visit('/signup');

      // Fill the form
      cy.getBySel('signup-first-name').type(newUser.firstName);
      cy.getBySel('signup-last-name').type(newUser.lastName);
      cy.getBySel('signup-username').type(newUser.username);
      cy.getBySel('signup-password').type(newUser.password);
      cy.getBySel('signup-confirmPassword').type(newUser.password);

      // Submit – the button is disabled until the form is valid
      cy.getBySel('signup-submit').should('not.be.disabled').click();

      // After successful sign‑up the app redirects to the home page.
      // Verify that the side‑navigation now shows the newly created username.
      cy.location('pathname', { timeout: 10000 }).should('eq', '/');
      cy.getBySel('sidenav-username').should('contain', newUser.username);
    });
  });

  context('Sign‑in', () => {
    const existingUser = {
      username: 'testuser',
      // The password is seeded via the `db:seed` task (see .env defaults)
      password: defaultPassword,
    };

    it('signs in with valid credentials', () => {
      cy.login(existingUser.username, existingUser.password);

      // Verify that we are redirected to the dashboard (home) and the username appears.
      cy.location('pathname').should('eq', '/');
      cy.getBySel('sidenav-username').should('contain', existingUser.username);
    });

    it('shows validation errors when fields are empty', () => {
      cy.visit('/signin');

      // The submit button should be disabled because the form is invalid.
      cy.getBySel('signin-submit').should('be.disabled');

      // Touch the fields to trigger validation messages.
      cy.getBySel('signin-username').focus().blur();
      cy.getBySel('signin-password').focus().blur();

      // Helper text appears – we assert that the button stays disabled.
      cy.getBySel('signin-username')
        .parent()
        .find('p.MuiFormHelperText-root')
        .should('contain', 'Username is required');

      cy.getBySel('signin-password')
        .parent()
        .find('p.MuiFormHelperText-root')
        .should('contain', 'Enter your password');

      cy.getBySel('signin-submit').should('be.disabled');
    });

    it('displays an error when credentials are incorrect', () => {
      cy.login(existingUser.username, 'wrongPassword');

      // The auth machine puts an error alert with data-test="signin-error"
      cy.getBySel('signin-error')
        .should('be.visible')
        .and('contain', 'Incorrect username or password');
    });

    it('persists the session when "Remember me" is checked', () => {
      // Login with the remember flag
      cy.login(existingUser.username, existingUser.password, true);

      // Verify we are logged in
      cy.getBySel('sidenav-username').should('contain', existingUser.username);

      // Reload the page – the session cookie should keep us logged in.
      cy.reload();

      // Still logged in after reload
      cy.getBySel('sidenav-username').should('contain', existingUser.username);
    });
  });

  context('Logout', () => {
    const user = {
      username: 'testuser',
      password: defaultPassword,
    };

    beforeEach(() => {
      // Ensure we start each logout test logged in.
      cy.loginByApi(user.username, user.password);
      cy.visit('/');
      cy.getBySel('sidenav-username').should('contain', user.username);
    });

    it('logs out via XState and redirects to sign‑in page', () => {
      // The logout button is part of the user‑onboarding dialog, but the
      // application also provides a global logout via XState.
      cy.logoutByXstate();

      // After logout we should be on the sign‑in page.
      cy.location('pathname').should('eq', '/signin');

      // The sign‑in form should be visible again.
      cy.getBySel('signin-username').should('be.visible');
    });
  });
});
