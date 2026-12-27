/// <reference types="cypress" />

/**
 * Cypress Authentication Acceptance Tests
 *
 * Covers:
 *  - Redirection of unauthenticated users
 *  - Sign‑in form validation
 *  - Invalid credentials handling
 *  - Successful sign‑in (including remember‑me persistence)
 *  - Sign‑out flow
 *  - Sign‑up flow with automatic login
 *
 * Utilises custom commands defined in `cypress/support/commands.ts`:
 *  - cy.login(username, password, remember?)
 *  - cy.logoutByXstate()
 *  - cy.database(operation, entity, query)
 *
 * The backend test data is seeded before the suite runs via the
 * `db:seed` task defined in `cypress/plugins/index.ts`.
 */

describe('Authentication', () => {
  // Seed the in‑memory DB once for the whole suite
  before(() => {
    cy.task('db:seed');
  });

  // Ensure each test starts from a clean state
  beforeEach(() => {
    // clear cookies / local storage to avoid cross‑test contamination
    cy.clearCookies();
    cy.clearLocalStorage();
    // start from the root URL – unauthenticated users will be redirected
    cy.visit('/');
  });

  /**
   * Unauthenticated users should be redirected to the sign‑in page.
   */
  it('redirects unauthenticated user to sign‑in page', () => {
    cy.location('pathname').should('eq', '/signin');
    cy.getBySel('signin-username').should('exist');
  });

  /**
   * The sign‑in form should enforce validation rules and disable the submit
   * button until the form is valid.
   */
  it('validates sign‑in form and disables submit button when invalid', () => {
    // initially disabled
    cy.getBySel('signin-submit').should('be.disabled');

    // type a username – still disabled because password is missing/invalid
    cy.getBySel('signin-username').type('anyuser');
    cy.getBySel('signin-submit').should('be.disabled');

    // type a short password (less than 4 chars) – still disabled
    cy.getBySel('signin-password').type('123');
    cy.getBySel('signin-submit').should('be.disabled');

    // type a valid password – button becomes enabled
    cy.getBySel('signin-password').clear().type('validPass');
    cy.getBySel('signin-submit').should('not.be.disabled');
  });

  /**
   * Attempting to sign in with wrong credentials should display an error.
   */
  it('shows an error message on invalid credentials', () => {
    cy.login('nonexistent', 'wrongPassword');
    cy.getBySel('signin-error')
      .should('be.visible')
      .and('contain', 'Incorrect username or password');
  });

  /**
   * Successful sign‑in should redirect to the dashboard and display the
   * logged‑in user’s name in the sidenav.
   */
  it('signs in a seeded user and redirects to dashboard', () => {
    // Retrieve a seeded user from the test DB
    cy.database('find', 'users', { username: 'testuser' }).then((user: any) => {
      const username = user.username;
      const password = Cypress.env('defaultPassword');

      cy.login(username, password);
      cy.location('pathname').should('eq', '/');
      cy.getBySel('sidenav-username').should('contain', username);
    });
  });

  /**
   * When “Remember me” is checked, the session should survive a page reload.
   */
  it('persists session after reload when remember‑me is checked', () => {
    cy.database('find', 'users', { username: 'testuser' }).then((user: any) => {
      const username = user.username;
      const password = Cypress.env('defaultPassword');

      cy.login(username, password, true);
      cy.location('pathname').should('eq', '/');
      cy.reload();
      // still logged in after reload
      cy.location('pathname').should('eq', '/');
      cy.getBySel('sidenav-username').should('contain', username);
    });
  });

  /**
   * Signing out should clear the session and redirect back to the sign‑in page.
   */
  it('logs out the current user', () => {
    cy.database('find', 'users', { username: 'testuser' }).then((user: any) => {
      const username = user.username;
      const password = Cypress.env('defaultPassword');

      cy.login(username, password);
      cy.location('pathname').should('eq', '/');

      // Use the XState logout command (matches the app’s logout flow)
      cy.logoutByXstate();

      // After logout we should be back on the sign‑in page
      cy.location('pathname').should('eq', '/signin');
      cy.getBySel('signin-username').should('exist');
    });
  });

  /**
   * New users can sign up, after which they are automatically logged in.
   */
  it('signs up a new user and logs them in automatically', () => {
    const timestamp = Date.now();
    const newUser = {
      firstName: 'John',
      lastName: 'Doe',
      username: `john${timestamp}`,
      password: 'Password123',
    };

    cy.visit('/signup');

    cy.getBySel('signup-first-name').type(newUser.firstName);
    cy.getBySel('signup-last-name').type(newUser.lastName);
    cy.getBySel('signup-username').type(newUser.username);
    cy.getBySel('signup-password').type(newUser.password);
    cy.getBySel('signup-confirmPassword').type(newUser.password);

    // Submit the sign‑up form
    cy.getBySel('signup-submit').click();

    // The app should redirect to the dashboard and show the new username
    cy.location('pathname').should('eq', '/');
    cy.getBySel('sidenav-username').should('contain', newUser.username);
  });
});
