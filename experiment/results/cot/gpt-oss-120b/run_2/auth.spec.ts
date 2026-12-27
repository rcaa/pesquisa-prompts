/// <reference types="cypress" />

/**
 * Cypress Real World App – Authentication UI tests
 *
 * Covers:
 *  • Sign‑up flow (including form validation)
 *  • Sign‑in flow (including remember‑me persistence)
 *  • Invalid credentials handling
 *  • Session persistence & logout
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *  - cy.login(username, password, remember?)
 *  - cy.logoutByXstate()
 *  - cy.getBySel / cy.getBySelLike
 *
 * The backend test‑data routes are seeded before the suite runs.
 */

describe('Authentication', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword');

  // -------------------------------------------------------------------------
  // Global hooks
  // -------------------------------------------------------------------------
  before(() => {
    // Seed the in‑memory DB with the default data set
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Ensure a clean session before each test
    cy.clearCookies();
    cy.clearLocalStorage();
  });

  // -------------------------------------------------------------------------
  // Helper – generate a random user payload using faker (already a dependency)
  // -------------------------------------------------------------------------
  const generateUser = () => {
    const faker = require('faker');
    const username = `cypress_${Date.now()}`;
    const password = defaultPassword;
    return {
      firstName: faker.name.firstName(),
      lastName: faker.name.lastName(),
      username,
      password,
    };
  };

  // -------------------------------------------------------------------------
  // Sign‑up tests
  // -------------------------------------------------------------------------
  it('allows a new user to sign up and shows onboarding dialog', () => {
    const newUser = generateUser();

    cy.visit('/signup');

    // Fill the sign‑up form
    cy.getBySel('signup-first-name').type(newUser.firstName);
    cy.getBySel('signup-last-name').type(newUser.lastName);
    cy.getBySel('signup-username').type(newUser.username);
    cy.getBySel('signup-password').type(newUser.password);
    cy.getBySel('signup-confirmPassword').type(newUser.password);
    cy.getBySel('signup-submit').click();

    // After successful sign‑up the app redirects to the home page and
    // shows the onboarding dialog (bank‑account creation step)
    cy.location('pathname').should('eq', '/');
    cy.getBySel('user-onboarding-dialog')
      .should('be.visible')
      .within(() => {
        cy.getBySel('user-onboarding-dialog-title')
          .should('contain.text', 'Get Started with Real World App');
      });

    // The sidenav should now display the newly created username
    cy.getBySel('sidenav-username').should('contain.text', newUser.username);
  });

  it('shows validation errors on the sign‑up form', () => {
    cy.visit('/signup');

    // Submit empty form – each required field should display an error
    cy.getBySel('signup-submit').click();

    cy.getBySel('signup-first-name')
      .parent()
      .should('contain.text', 'First Name is required');
    cy.getBySel('signup-last-name')
      .parent()
      .should('contain.text', 'Last Name is required');
    cy.getBySel('signup-username')
      .parent()
      .should('contain.text', 'Username is required');
    cy.getBySel('signup-password')
      .parent()
      .should('contain.text', 'Enter your password');
    cy.getBySel('signup-confirmPassword')
      .parent()
      .should('contain.text', 'Confirm your password');

    // Password mismatch
    cy.getBySel('signup-password').type('abcd');
    cy.getBySel('signup-confirmPassword').type('efgh');
    cy.getBySel('signup-submit').click();

    cy.getBySel('signup-confirmPassword')
      .parent()
      .should('contain.text', 'Password does not match');
  });

  // -------------------------------------------------------------------------
  // Sign‑in tests
  // -------------------------------------------------------------------------
  it('allows an existing user to sign in', () => {
    // The default seeded user is "demo" (username) – adjust if needed
    const username = 'demo';

    cy.login(username, defaultPassword);

    // Verify we are on the home page and the sidenav shows the username
    cy.location('pathname').should('eq', '/');
    cy.getBySel('sidenav-username').should('contain.text', username);
  });

  it('shows an error message when credentials are invalid', () => {
    cy.visit('/signin');

    cy.getBySel('signin-username').type('nonexistent');
    cy.getBySel('signin-password').type('wrongpass');
    cy.getBySel('signin-submit').click();

    // The server returns 401 and the UI displays an alert with data-test="signin-error"
    cy.getBySel('signin-error')
      .should('be.visible')
      .and('contain.text', 'Incorrect username or password');
  });

  it('persists the session when "Remember me" is checked', () => {
    const username = 'demo';

    // Log in with the remember‑me flag
    cy.login(username, defaultPassword, true);

    // Verify login succeeded
    cy.getBySel('sidenav-username').should('contain.text', username);

    // Reload the page – the session cookie should still be valid
    cy.reload();

    // Still logged in
    cy.getBySel('sidenav-username').should('contain.text', username);
  });

  // -------------------------------------------------------------------------
  // Logout test
  // -------------------------------------------------------------------------
  it('logs out correctly and redirects to sign‑in page', () => {
    const username = 'demo';

    // Ensure we are logged in first
    cy.login(username, defaultPassword);
    cy.getBySel('sidenav-username').should('contain.text', username);

    // Trigger logout via the XState helper (matches the app’s logout flow)
    cy.logoutByXstate();

    // After logout the app redirects to /signin and the sidenav username disappears
    cy.location('pathname').should('eq', '/signin');
    cy.getBySel('sidenav-username').should('not.exist');
  });
});
