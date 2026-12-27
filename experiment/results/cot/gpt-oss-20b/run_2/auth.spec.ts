/// <reference types="cypress" />

/**
 * Cypress Real World App – Authentication Acceptance Tests
 *
 * These tests exercise the core user authentication flows:
 *  • Sign‑up (validation & success)
 *  • Sign‑in (UI & XState, validation & error handling)
 *  • Session persistence & redirection
 *  • Sign‑out
 *
 * The tests rely on the custom commands defined in
 * `cypress/support/commands.ts` and the backend test‑data API.
 */

describe('Authentication – UI', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword') || 'password123';

  /**
   * Seed the database before each test run.
   * The `db:seed` task resets the DB to a known state.
   */
  beforeEach(() => {
    cy.task('db:seed');
  });

  /**
   * Helper to generate a unique username for sign‑up tests.
   */
  const uniqueUsername = () => `user_${Date.now()}`;

  /**
   * Sign‑up flow – happy path
   */
  it('should allow a new user to sign up and redirect to the dashboard', () => {
    const username = uniqueUsername();
    const firstName = 'John';
    const lastName = 'Doe';
    const password = 'secret123';

    cy.visit('/signup');

    // Fill the form
    cy.getBySel('signup-first-name').type(firstName);
    cy.getBySel('signup-last-name').type(lastName);
    cy.getBySel('signup-username').type(username);
    cy.getBySel('signup-password').type(password);
    cy.getBySel('signup-confirmPassword').type(password);

    // Submit
    cy.getBySel('signup-submit').click();

    // The app should redirect to the dashboard (home page)
    cy.url().should('eq', `${Cypress.config('baseUrl')}/`);

    // Verify that the user is logged in by checking the sidenav username
    cy.getBySel('sidenav-username').should('contain', username);

    // Optional visual snapshot
    cy.percySnapshot('Signup – Dashboard');
  });

  /**
   * Sign‑up validation – missing fields
   */
  it('should show validation errors when required fields are missing', () => {
    cy.visit('/signup');

    // Submit empty form
    cy.getBySel('signup-submit').click();

    // Expect validation messages
    cy.getBySel('signup-first-name')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'First Name is required');

    cy.getBySel('signup-last-name')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Last Name is required');

    cy.getBySel('signup-username')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Username is required');

    cy.getBySel('signup-password')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Enter your password');

    cy.getBySel('signup-confirmPassword')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Confirm your password');
  });

  /**
   * Sign‑up validation – password mismatch
   */
  it('should show an error when password and confirm password do not match', () => {
    cy.visit('/signup');

    cy.getBySel('signup-first-name').type('Jane');
    cy.getBySel('signup-last-name').type('Smith');
    cy.getBySel('signup-username').type(uniqueUsername());
    cy.getBySel('signup-password').type('password1');
    cy.getBySel('signup-confirmPassword').type('password2');

    cy.getBySel('signup-submit').click();

    cy.getBySel('signup-confirmPassword')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Password does not match');
  });

  /**
   * Sign‑in flow – happy path (UI)
   */
  it('should allow an existing user to sign in via the UI and stay logged in', () => {
    // Seed a known user via the test‑data API
    const username = 'existing_user';
    const password = defaultPassword;

    cy.request('POST', `${apiUrl}/testData/seed`).then(() => {
      // The seed creates a user with username 'existing_user'
      cy.visit('/signin');

      cy.getBySel('signin-username').type(username);
      cy.getBySel('signin-password').type(password);
      cy.getBySel('signin-submit').click();

      // Wait for the login request to finish
      cy.wait('@loginUser');

      // Verify redirection to dashboard
      cy.url().should('eq', `${Cypress.config('baseUrl')}/`);

      // Verify user is displayed in the sidenav
      cy.getBySel('sidenav-username').should('contain', username);
    });
  });

  /**
   * Sign‑in flow – XState integration
   */
  it('should allow an existing user to sign in via XState and stay logged in', () => {
    const username = 'existing_user';
    const password = defaultPassword;

    cy.visit('/signin');

    cy.loginByXstate(username, password).then(() => {
      // After XState login, the app should redirect to the dashboard
      cy.url().should('eq', `${Cypress.config('baseUrl')}/`);

      // Verify user is displayed in the sidenav
      cy.getBySel('sidenav-username').should('contain', username);
    });
  });

  /**
   * Sign‑in validation – wrong credentials
   */
  it('should display an error message for invalid credentials', () => {
    cy.visit('/signin');

    cy.getBySel('signin-username').type('nonexistent');
    cy.getBySel('signin-password').type('wrongpass');
    cy.getBySel('signin-submit').click();

    cy.wait('@loginUser');

    cy.getBySel('signin-error')
      .should('be.visible')
      .and('contain', 'Incorrect username or password.');
  });

  /**
   * Session persistence – user remains logged in after page refresh
   */
  it('should keep the user logged in after a page refresh', () => {
    const username = 'existing_user';
    const password = defaultPassword;

    cy.visit('/signin');

    cy.getBySel('signin-username').type(username);
    cy.getBySel('signin-password').type(password);
    cy.getBySel('signin-submit').click();

    cy.wait('@loginUser');

    // Refresh the page
    cy.reload();

    // The user should still be on the dashboard
    cy.url().should('eq', `${Cypress.config('baseUrl')}/`);

    // And the sidenav should still show the username
    cy.getBySel('sidenav-username').should('contain', username);
  });

  /**
   * Sign‑out flow – UI
   */
  it('should log the user out and redirect to the sign‑in page', () => {
    const username = 'existing_user';
    const password = defaultPassword;

    cy.visit('/signin');

    cy.getBySel('signin-username').type(username);
    cy.getBySel('signin-password').type(password);
    cy.getBySel('signin-submit').click();

    cy.wait('@loginUser');

    // Click the logout button in the sidenav
    cy.getBySel('sidenav-logout').click();

    // Verify redirection to sign‑in
    cy.url().should('eq', `${Cypress.config('baseUrl')}/signin`);

    // The user should no longer be visible in the sidenav
    cy.getBySel('sidenav-username').should('not.exist');
  });

  /**
   * Sign‑out flow – XState
   */
  it('should log the user out via XState and redirect to the sign‑in page', () => {
    const username = 'existing_user';
    const password = defaultPassword;

    cy.visit('/signin');

    cy.loginByXstate(username, password).then(() => {
      // Use XState logout command
      cy.logoutByXstate();

      // Verify redirection to sign‑in
      cy.url().should('eq', `${Cypress.config('baseUrl')}/signin`);
    });
  });

  /**
   * Redirection – unauthenticated user accessing a protected route
   */
  it('should redirect unauthenticated users to the sign‑in page when accessing the dashboard', () => {
    cy.visit('/');

    // The app should redirect to /signin
    cy.url().should('eq', `${Cypress.config('baseUrl')}/signin`);
  });

  /**
   * Remember me – session persistence across browser restarts
   * (Note: Cypress runs in a single session; we simulate by setting the cookie)
   */
  it('should keep the user logged in when "Remember me" is checked', () => {
    const username = 'existing_user';
    const password = defaultPassword;

    cy.visit('/signin');

    cy.getBySel('signin-username').type(username);
    cy.getBySel('signin-password').type(password);
    cy.getBySel('signin-remember-me').find('input').check();
    cy.getBySel('signin-submit').click();

    cy.wait('@loginUser');

    // Simulate closing the browser by clearing the session cookie
    cy.clearCookie('connect.sid');

    // Reload the page – the "Remember me" cookie should keep the session alive
    cy.reload();

    // The user should still be on the dashboard
    cy.url().should('eq', `${Cypress.config('baseUrl')}/`);
    cy.getBySel('sidenav-username').should('contain', username);
  });
});
