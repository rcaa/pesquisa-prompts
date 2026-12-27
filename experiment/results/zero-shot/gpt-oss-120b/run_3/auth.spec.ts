/// <reference types="cypress" />

/**
 * Cypress authentication acceptance tests for the Real World App.
 *
 * The tests cover:
 *  - Redirection of unauthenticated users
 *  - Sign‑in form validation
 *  - Successful sign‑in (including “remember me” persistence)
 *  - Sign‑out
 *  - Sign‑up form validation
 *  - End‑to‑end sign‑up → sign‑in flow
 *
 * All selectors use the `data-test` attributes defined in the UI components.
 * Custom commands from `cypress/support/commands.ts` are leveraged where
 * appropriate (e.g. `cy.login`, `cy.logoutByXstate`, `cy.getBySel`).
 */

describe('Authentication', () => {
  // Seed the in‑memory DB before the whole suite runs
  before(() => {
    cy.task('db:seed');
  });

  // Ensure each test starts from the root URL
  beforeEach(() => {
    cy.visit('/');
  });

  /**
   * Helper – the default seeded user.
   * The seed creates a user with a known password (exposed via env var).
   * Adjust the username if the seed data changes.
   */
  const defaultUser = {
    username: 'testuser', // <-- change if seed uses a different username
    password: Cypress.env('defaultPassword') as string,
  };

  it('redirects unauthenticated users to the sign‑in page', () => {
    cy.location('pathname').should('eq', '/signin');
  });

  it('displays validation errors when signing in with empty fields', () => {
    cy.getBySel('signin-submit').click();

    // Formik shows the validation messages as text nodes
    cy.contains('Username is required').should('be.visible');
    cy.contains('Enter your password').should('be.visible');
  });

  it('displays validation error for a password that is too short', () => {
    cy.getBySel('signin-username').type(defaultUser.username);
    cy.getBySel('signin-password').type('123'); // < 4 chars

    // The submit button stays disabled because the form is invalid
    cy.getBySel('signin-submit').should('be.disabled');

    // The specific validation message should be visible
    cy.contains('Password must contain at least 4 characters').should('be.visible');
  });

  it('allows a user to sign in with correct credentials', () => {
    cy.login(defaultUser.username, defaultUser.password);

    // After a successful login the app redirects away from /signin
    cy.location('pathname').should('not.eq', '/signin');

    // The sidenav shows the logged‑in username
    cy.getBySel('sidenav-username')
      .should('be.visible')
      .and('contain', defaultUser.username);
  });

  it('persists the session when “Remember me” is checked', () => {
    cy.login(defaultUser.username, defaultUser.password, true);

    // Verify we are logged in
    cy.getBySel('sidenav-username')
      .should('be.visible')
      .and('contain', defaultUser.username);

    // Reload the page – the session should survive because of the cookie
    cy.reload();

    cy.getBySel('sidenav-username')
      .should('be.visible')
      .and('contain', defaultUser.username);
  });

  it('logs out correctly and redirects to sign‑in', () => {
    // First log in
    cy.login(defaultUser.username, defaultUser.password);

    // Use the XState logout command (the UI has a logout button in the onboarding dialog,
    // but the command works globally)
    cy.logoutByXstate();

    // After logout the user should be back on the sign‑in page
    cy.location('pathname').should('eq', '/signin');
  });

  it('shows sign‑up validation errors for empty fields and mismatched passwords', () => {
    cy.visit('/signup');

    // Submit without filling anything
    cy.getBySel('signup-submit').click();

    cy.contains('First Name is required').should('be.visible');
    cy.contains('Last Name is required').should('be.visible');
    cy.contains('Username is required').should('be.visible');
    cy.contains('Enter your password').should('be.visible');
    cy.contains('Confirm your password').should('be.visible');

    // Fill passwords that do not match
    cy.getBySel('signup-password').type('Password123');
    cy.getBySel('signup-confirmPassword').type('DifferentPassword');

    cy.contains('Password does not match').should('be.visible');
  });

  it('allows a new user to sign up and then sign in', () => {
    const timestamp = Date.now();
    const newUser = {
      firstName: 'John',
      lastName: 'Doe',
      username: `john${timestamp}`,
      password: 'Password123',
    };

    // ----- Sign‑up -----
    cy.visit('/signup');

    cy.getBySel('signup-first-name').type(newUser.firstName);
    cy.getBySel('signup-last-name').type(newUser.lastName);
    cy.getBySel('signup-username').type(newUser.username);
    cy.getBySel('signup-password').type(newUser.password);
    cy.getBySel('signup-confirmPassword').type(newUser.password);
    cy.getBySel('signup-submit').click();

    // The app redirects to the sign‑in page after a successful sign‑up
    cy.location('pathname').should('eq', '/signin');

    // ----- Sign‑in with the newly created credentials -----
    cy.login(newUser.username, newUser.password);

    // Verify we are logged in as the new user
    cy.getBySel('sidenav-username')
      .should('be.visible')
      .and('contain', newUser.username);
  });
});
