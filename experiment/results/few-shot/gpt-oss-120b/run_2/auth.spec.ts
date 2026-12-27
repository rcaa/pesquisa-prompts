/// <reference types="cypress" />

/**
 * Cypress Real World App – Authentication UI tests
 *
 * Covers:
 *  • Sign‑up flow (valid submission & form validation)
 *  • Sign‑in flow (valid, remember‑me persistence, invalid credentials)
 *  • Session redirection for unauthenticated users
 *  • Sign‑out flow
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`
 * and the database seed task defined in `cypress/plugins/index.ts`.
 */

describe('Authentication', () => {
  const defaultUser = {
    username: 'demo',
    password: Cypress.env('defaultPassword') as string,
  };

  beforeEach(() => {
    // Reset DB to a known state before each test
    cy.task('db:seed');
    // Ensure we start from a clean page
    cy.clearCookies();
    cy.clearLocalStorage();
  });

  /**
   * Helper – asserts that the main authenticated view is displayed.
   * In the Real World App the transaction feed is the first screen after login.
   */
  const assertAuthenticatedView = () => {
    // The transaction list items are rendered with data-test like "transaction-item-<id>"
    cy.getBySelLike('transaction-item')
      .should('exist')
      .and('have.length.greaterThan', 0);
  };

  it('redirects unauthenticated users to the sign‑in page', () => {
    cy.visit('/');
    cy.location('pathname').should('eq', '/signin');
    cy.getBySel('signin-username').should('be.visible');
  });

  it('allows a user to sign up with valid details', () => {
    cy.server();
    cy.route('POST', '/users').as('createUser');

    cy.visit('/signup');

    // Fill the sign‑up form
    cy.getBySel('signup-first-name').type('Cypress');
    cy.getBySel('signup-last-name').type('Tester');
    cy.getBySel('signup-username').type('cypress_user');
    cy.getBySel('signup-password').type('Password123');
    cy.getBySel('signup-confirmPassword').type('Password123');

    // Submit
    cy.getBySel('signup-submit').click();

    // Verify request
    cy.wait('@createUser')
      .its('status')
      .should('eq', 201);

    // After successful sign‑up the app logs the user in and shows the dashboard
    assertAuthenticatedView();

    // Verify that the newly created user appears in the side‑nav (username)
    cy.getBySel('sidenav-username').should('contain', 'cypress_user');
  });

  it('prevents sign‑up submission when required fields are missing', () => {
    cy.visit('/signup');

    // Submit button should be disabled initially
    cy.getBySel('signup-submit').should('be.disabled');

    // Fill only first name – still disabled
    cy.getBySel('signup-first-name').type('Cypress');
    cy.getBySel('signup-submit').should('be.disabled');

    // Fill last name – still disabled
    cy.getBySel('signup-last-name').type('Tester');
    cy.getBySel('signup-submit').should('be.disabled');

    // Fill username – still disabled because passwords missing
    cy.getBySel('signup-username').type('cypress_user');
    cy.getBySel('signup-submit').should('be.disabled');

    // Fill mismatching passwords – still disabled
    cy.getBySel('signup-password').type('Password123');
    cy.getBySel('signup-confirmPassword').type('WrongPassword');
    cy.getBySel('signup-submit').should('be.disabled');

    // Correct confirm password – button becomes enabled
    cy.getBySel('signup-confirmPassword')
      .clear()
      .type('Password123');
    cy.getBySel('signup-submit').should('not.be.disabled');
  });

  it('allows a user to sign in with valid credentials', () => {
    cy.server();
    cy.route('POST', '/login').as('loginUser');
    cy.route('GET', '/checkAuth').as('checkAuth');

    cy.login(defaultUser.username, defaultUser.password);

    // Verify login request
    cy.wait('@loginUser')
      .its('status')
      .should('eq', 200);

    // Verify that the auth check runs after login
    cy.wait('@checkAuth')
      .its('status')
      .should('eq', 200);

    // Authenticated view should be visible
    assertAuthenticatedView();

    // Username should appear in the side‑nav
    cy.getBySel('sidenav-username').should('contain', defaultUser.username);
  });

  it('persists session when "Remember me" is checked', () => {
    cy.server();
    cy.route('POST', '/login').as('loginUser');

    // Login with remember‑me
    cy.login(defaultUser.username, defaultUser.password, true);

    cy.wait('@loginUser').its('status').should('eq', 200);
    assertAuthenticatedView();

    // Reload the page – session should survive
    cy.reload();

    // Still on the authenticated view, no redirect to /signin
    cy.location('pathname').should('not.eq', '/signin');
    assertAuthenticatedView();
  });

  it('shows an error message for invalid credentials', () => {
    cy.server();
    cy.route('POST', '/login').as('loginUser');

    // Attempt login with wrong password
    cy.login(defaultUser.username, 'incorrectPassword');

    cy.wait('@loginUser')
      .its('status')
      .should('eq', 401);

    // UI should display an error alert
    cy.getBySel('signin-error')
      .should('be.visible')
      .and('contain', 'Incorrect username or password');
  });

  it('allows a signed‑in user to sign out', () => {
    // First sign in via XState command (ensures proper state machine flow)
    cy.loginByXstate(defaultUser.username, defaultUser.password);
    assertAuthenticatedView();

    // Trigger logout via XState command
    cy.logoutByXstate();

    // After logout we should be back on the sign‑in page
    cy.location('pathname').should('eq', '/signin');
    cy.getBySel('signin-username').should('be.visible');

    // Ensure the session cookie is cleared
    cy.getCookie('connect.sid').should('not.exist');
  });

  it('redirects to sign‑in after session expiration', () => {
    // Log in normally
    cy.login(defaultUser.username, defaultUser.password);
    assertAuthenticatedView();

    // Manually clear the session cookie to simulate expiration
    cy.clearCookie('connect.sid');

    // Force a page reload – app should detect missing auth and redirect
    cy.reload();
    cy.location('pathname').should('eq', '/signin');
    cy.getBySel('signin-username').should('be.visible');
  });
});
