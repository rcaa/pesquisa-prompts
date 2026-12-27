/// <reference types="cypress" />

/**
 * Cypress Real World App – Authentication Acceptance Tests
 *
 * Covers:
 *  • Sign‑up flow (valid data)
 *  • Sign‑in flow (valid & invalid credentials)
 *  • “Remember me” session persistence
 *  • Sign‑out
 *  • Form validation & UI feedback
 *  • Guarded route redirection for unauthenticated users
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`
 * and the data‑test selectors present in the UI components.
 */

describe('Authentication', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword');

  // Helper to generate a unique username for sign‑up tests
  const uniqueUsername = () => `cypress_user_${Date.now()}`;

  before(() => {
    // Reset & seed the test database once for the whole suite
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Ensure a clean session before each test
    cy.clearCookies();
    cy.clearLocalStorage();
  });

  context('Sign‑up', () => {
    const user = {
      firstName: 'Cypress',
      lastName: 'Tester',
      username: uniqueUsername(),
      password: 'Password123',
    };

    beforeEach(() => {
      cy.server();
      cy.route('POST', '/users').as('createUser');
      cy.visit('/signup');
    });

    it('allows a new user to register and redirects to the home page', () => {
      // Fill the sign‑up form
      cy.getBySel('signup-first-name').type(user.firstName);
      cy.getBySel('signup-last-name').type(user.lastName);
      cy.getBySel('signup-username').type(user.username);
      cy.getBySel('signup-password').type(user.password);
      cy.getBySel('signup-confirmPassword').type(user.password);
      cy.getBySel('signup-submit').click();

      // Wait for the backend request
      cy.wait('@createUser')
        .its('status')
        .should('eq', 201);

      // After successful sign‑up the app redirects to the main view.
      // The sidenav shows the logged‑in username.
      cy.getBySel('sidenav-username')
        .should('be.visible')
        .and('contain', user.username);
    });
  });

  context('Sign‑in', () => {
    const existingUser = {
      username: 'demo',
      password: defaultPassword,
    };

    beforeEach(() => {
      cy.server();
      cy.route('POST', '/login').as('loginUser');
      cy.route('GET', '/checkAuth').as('checkAuth');
    });

    it('signs in with valid credentials', () => {
      cy.login(existingUser.username, existingUser.password);

      // Verify the login request succeeded
      cy.wait('@loginUser')
        .its('status')
        .should('eq', 200);

      // The app should display the username in the sidenav
      cy.getBySel('sidenav-username')
        .should('be.visible')
        .and('contain', existingUser.username);
    });

    it('shows an error message with invalid credentials', () => {
      cy.login('invalid_user', 'wrongPassword');

      // The login request fails (401)
      cy.wait('@loginUser')
        .its('status')
        .should('eq', 401);

      // UI error feedback
      cy.getBySel('signin-error')
        .should('be.visible')
        .and('contain', 'Incorrect username or password');
    });

    it('persists the session when “Remember me” is checked', () => {
      cy.login(existingUser.username, existingUser.password, true);

      // Ensure we are logged in
      cy.getBySel('sidenav-username')
        .should('contain', existingUser.username);

      // Reload the page – the session cookie should survive
      cy.reload();

      // Still logged in after reload
      cy.getBySel('sidenav-username')
        .should('contain', existingUser.username);
    });

    it('prevents access to a protected route when unauthenticated', () => {
      // Ensure we are logged out
      cy.logoutByXstate();

      // Attempt to visit a protected page directly
      cy.visit('/transactions', { failOnStatusCode: false });

      // The app should redirect to the sign‑in page
      cy.location('pathname').should('eq', '/signin');
    });
  });

  context('Sign‑out', () => {
    const user = {
      username: 'demo',
      password: defaultPassword,
    };

    beforeEach(() => {
      cy.server();
      cy.route('POST', '/logout').as('logoutUser');
      // Log in via UI to have a real session
      cy.login(user.username, user.password);
      cy.getBySel('sidenav-username')
        .should('contain', user.username);
    });

    it('logs out the current user and redirects to sign‑in', () => {
      // Trigger logout via the XState helper (mirrors UI logout flow)
      cy.logoutByXstate();

      // Verify the logout request
      cy.wait('@logoutUser')
        .its('status')
        .should('eq', 200);

      // After logout the app should show the sign‑in page
      cy.location('pathname').should('eq', '/signin');

      // Sidenav username should no longer be present
      cy.get('body').should('not.contain', user.username);
    });
  });

  context('Form validation', () => {
    beforeEach(() => {
      cy.visit('/signin');
    });

    it('disables the submit button when fields are empty', () => {
      cy.getBySel('signin-submit')
        .should('be.disabled');
    });

    it('shows validation errors for short passwords', () => {
      cy.getBySel('signin-username').type('anyuser');
      cy.getBySel('signin-password').type('123'); // less than 4 chars
      // The submit button stays disabled because the form is invalid
      cy.getBySel('signin-submit')
        .should('be.disabled');

      // Formik displays the validation message under the password field
      cy.get('[data-test=signin-password]')
        .parent()
        .find('p')
        .should('be.visible')
        .and('contain', 'Password must contain at least 4 characters');
    });
  });
});
