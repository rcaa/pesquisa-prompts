/// <reference types="cypress" />

/**
 * Cypress Real World App – Authentication UI tests
 *
 * Covers:
 *  • Sign‑up flow (including UI validation)
 *  • Sign‑in flow (valid & invalid credentials)
 *  • “Remember me” session persistence
 *  • Sign‑out via UI
 *  • Form validation & disabled submit buttons
 *
 * Uses the project's custom commands and data‑test selectors.
 */

describe('Authentication', () => {
  const defaultPassword = Cypress.env('defaultPassword') as string;

  /**
   * Seed the in‑memory DB once for the whole suite.
   * Individual tests create their own users via the API to keep them isolated.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Common network stubs for auth‑related endpoints.
   */
  beforeEach(() => {
    cy.server();
    cy.route('POST', '/login').as('login');
    cy.route('GET', '/checkAuth').as('checkAuth');
    cy.route('POST', '/logout').as('logout');
    cy.route('POST', '/users').as('signup');
  });

  /**
   * Helper – creates a user directly via the backend API.
   */
  const createUserViaApi = (username: string, password: string) => {
    return cy
      .request('POST', `${Cypress.env('apiUrl')}/users`, {
        firstName: 'Test',
        lastName: 'User',
        username,
        password,
      })
      .then((resp) => {
        expect(resp.status).to.eq(201);
        return resp.body.user;
      });
  };

  it('allows a new user to sign up and redirects to the dashboard', () => {
    const username = `newuser_${Date.now()}`;
    const password = defaultPassword;

    cy.visit('/signup');

    // Fill the sign‑up form
    cy.getBySel('signup-first-name').type('John');
    cy.getBySel('signup-last-name').type('Doe');
    cy.getBySel('signup-username').type(username);
    cy.getBySel('signup-password').type(password);
    cy.getBySel('signup-confirmPassword').type(password);

    // Submit – the button should be enabled now
    cy.getBySel('signup-submit')
      .should('not.be.disabled')
      .click();

    // The app creates the user (POST /users) and then logs the user in (POST /login)
    cy.wait('@signup').its('status').should('eq', 201);
    cy.wait('@login').its('status').should('eq', 200);

    // After a successful sign‑up the user is redirected to the main view
    cy.location('pathname').should('match', /\/transactions|\/$/);

    // Verify that the side‑navigation shows the newly created username
    cy.getBySel('sidenav-username').should('contain', username);
  });

  it('prevents sign‑up when required fields are missing', () => {
    cy.visit('/signup');

    // All fields empty – submit button must stay disabled
    cy.getBySel('signup-submit').should('be.disabled');

    // Fill only first name – still disabled
    cy.getBySel('signup-first-name').type('Jane');
    cy.getBySel('signup-submit').should('be.disabled');

    // Fill the rest except password confirmation – still disabled
    cy.getBySel('signup-last-name').type('Doe');
    cy.getBySel('signup-username').type('janedoe');
    cy.getBySel('signup-password').type('Secret123');
    cy.getBySel('signup-submit').should('be.disabled');

    // Mismatching password confirmation shows validation error
    cy.getBySel('signup-confirmPassword').type('Wrong123');
    cy.getBySel('signup-submit').should('be.disabled');
    cy.get('[data-test=signup-confirmPassword]')
      .parent()
      .should('contain', 'Password does not match');
  });

  it('allows an existing user to sign in with valid credentials', () => {
    const username = `loginuser_${Date.now()}`;
    const password = defaultPassword;

    // Create the user via API first
    createUserViaApi(username, password).then(() => {
      cy.visit('/signin');

      // Fill sign‑in form
      cy.getBySel('signin-username').type(username);
      cy.getBySel('signin-password').type(password);
      cy.getBySel('signin-submit')
        .should('not.be.disabled')
        .click();

      // Verify login request succeeded
      cy.wait('@login').its('status').should('eq', 200);
      cy.wait('@checkAuth').its('status').should('eq', 200);

      // UI reflects logged‑in state
      cy.getBySel('sidenav-username').should('contain', username);
    });
  });

  it('shows an error message when signing in with invalid credentials', () => {
    cy.visit('/signin');

    cy.getBySel('signin-username').type('nonexistent');
    cy.getBySel('signin-password').type('wrongpassword');
    cy.getBySel('signin-submit').click();

    // The backend returns 401 – the UI displays the error alert
    cy.wait('@login').its('status').should('eq', 401);
    cy.getBySel('signin-error')
      .should('be.visible')
      .and('contain', 'Incorrect username or password');
  });

  it('disables the sign‑in button while the form is invalid', () => {
    cy.visit('/signin');

    // Empty form – button disabled
    cy.getBySel('signin-submit').should('be.disabled');

    // Only username – still disabled
    cy.getBySel('signin-username').type('anyuser');
    cy.getBySel('signin-submit').should('be.disabled');

    // Fill password – button becomes enabled
    cy.getBySel('signin-password').type('anypass');
    cy.getBySel('signin-submit').should('not.be.disabled');
  });

  it('persists the session when “Remember me” is checked', () => {
    const username = `remember_${Date.now()}`;
    const password = defaultPassword;

    createUserViaApi(username, password).then(() => {
      // Use the custom login command with the remember flag
      cy.login(username, password, true);

      // Verify we are logged in
      cy.getBySel('sidenav-username').should('contain', username);

      // Reload the page – the session should survive
      cy.reload();

      // Still logged in after reload
      cy.getBySel('sidenav-username').should('contain', username);
    });
  });

  it('logs out the user via the UI and redirects to sign‑in', () => {
    const username = `logout_${Date.now()}`;
    const password = defaultPassword;

    createUserViaApi(username, password).then(() => {
      cy.login(username, password);

      // Ensure we are logged in
      cy.getBySel('sidenav-username').should('contain', username);

      // Click the logout button (side navigation)
      cy.getBySel('sidenav-logout').click();

      // Verify logout request
      cy.wait('@logout').its('status').should('eq', 200);

      // User should be redirected to the sign‑in page
      cy.location('pathname').should('eq', '/signin');

      // Username should no longer be visible
      cy.getBySel('sidenav-username').should('not.exist');
    });
  });
});
