/// <reference types="cypress" />

// cypress/tests/ui/auth.spec.ts
// Cypress 5.4.0 – Authentication acceptance tests

describe('Authentication', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword') || 'password';

  // Seed the database before each test
  beforeEach(() => {
    cy.task('db:seed');
  });

  // ------------------------------------------------------------------
  // Helper: create a user via the API (used for sign‑up tests)
  // ------------------------------------------------------------------
  const createUserViaApi = (payload: any) => {
    return cy.request({
      method: 'POST',
      url: `${apiUrl}/users`,
      body: payload,
    });
  };

  // ------------------------------------------------------------------
  // Sign‑up tests
  // ------------------------------------------------------------------
  it('should sign up a new user successfully', () => {
    const newUser = {
      firstName: 'John',
      lastName: 'Doe',
      username: `john${Date.now()}`,
      password: 'secret123',
    };

    cy.visit('/signup');

    // Fill the form
    cy.getBySel('signup-first-name').type(newUser.firstName);
    cy.getBySel('signup-last-name').type(newUser.lastName);
    cy.getBySel('signup-username').type(newUser.username);
    cy.getBySel('signup-password').type(newUser.password);
    cy.getBySel('signup-confirmPassword').type(newUser.password);

    // Submit
    cy.getBySel('signup-submit').should('not.be.disabled').click();

    // After successful sign‑up the user is logged in and redirected
    cy.url().should('not.include', '/signup');
    cy.url().should('include', '/transactions');

    // The user name should appear in the side‑nav
    cy.getBySel('sidenav-username').should('contain', newUser.username);
  });

  it('should show validation errors on the sign‑up form', () => {
    cy.visit('/signup');

    // Submit empty form
    cy.getBySel('signup-submit').should('be.disabled');

    // Fill only first name
    cy.getBySel('signup-first-name').type('Jane');
    cy.getBySel('signup-submit').should('be.disabled');

    // Fill last name
    cy.getBySel('signup-last-name').type('Doe');
    cy.getBySel('signup-submit').should('be.disabled');

    // Fill username
    cy.getBySel('signup-username').type('janedoe');
    cy.getBySel('signup-submit').should('be.disabled');

    // Fill password but not confirm
    cy.getBySel('signup-password').type('pass1234');
    cy.getBySel('signup-submit').should('be.disabled');

    // Now fill confirm password with mismatch
    cy.getBySel('signup-confirmPassword').type('different');
    cy.getBySel('signup-submit').should('be.disabled');

    // Check error messages
    cy.getBySel('signup-confirmPassword')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Password does not match');
  });

  // ------------------------------------------------------------------
  // Sign‑in tests
  // ------------------------------------------------------------------
  it('should sign in an existing user', () => {
    // Create a user first
    const user = {
      firstName: 'Alice',
      lastName: 'Smith',
      username: `alice${Date.now()}`,
      password: 'mypassword',
    };
    createUserViaApi(user);

    cy.visit('/signin');

    cy.getBySel('signin-username').type(user.username);
    cy.getBySel('signin-password').type(user.password);
    cy.getBySel('signin-submit').should('not.be.disabled').click();

    // Should redirect to transactions
    cy.url().should('include', '/transactions');

    // Username should appear in side‑nav
    cy.getBySel('sidenav-username').should('contain', user.username);
  });

  it('should show an error for wrong credentials', () => {
    // Create a user
    const user = {
      firstName: 'Bob',
      lastName: 'Brown',
      username: `bob${Date.now()}`,
      password: 'correctpass',
    };
    createUserViaApi(user);

    cy.visit('/signin');

    cy.getBySel('signin-username').type(user.username);
    cy.getBySel('signin-password').type('wrongpass');
    cy.getBySel('signin-submit').should('not.be.disabled').click();

    // Error alert should appear
    cy.getBySel('signin-error')
      .should('be.visible')
      .and('contain', 'Incorrect username or password.');
  });

  it('should persist session when "Remember me" is checked', () => {
    // Create a user
    const user = {
      firstName: 'Carol',
      lastName: 'White',
      username: `carol${Date.now()}`,
      password: 'rememberme',
    };
    createUserViaApi(user);

    cy.visit('/signin');

    cy.getBySel('signin-username').type(user.username);
    cy.getBySel('signin-password').type(user.password);
    cy.getBySel('signin-remember-me').find('input').check();
    cy.getBySel('signin-submit').click();

    // After login, check the session cookie
    cy.getCookie('connect.sid').should('exist').then((cookie) => {
      // Cookie should have an expiration date in the future
      expect(cookie.expiration).to.be.greaterThan(Date.now());
    });
  });

  it('should redirect authenticated users away from the sign‑in page', () => {
    // Create and login a user
    const user = {
      firstName: 'Dave',
      lastName: 'Green',
      username: `dave${Date.now()}`,
      password: 'redirect',
    };
    createUserViaApi(user);

    cy.login(user.username, user.password);

    // Visit the sign‑in page
    cy.visit('/signin');

    // Should be redirected to the default authenticated route
    cy.url().should('not.include', '/signin');
    cy.url().should('include', '/transactions');
  });

  // ------------------------------------------------------------------
  // Logout tests
  // ------------------------------------------------------------------
  it('should log out successfully', () => {
    // Create and login a user
    const user = {
      firstName: 'Eve',
      lastName: 'Black',
      username: `eve${Date.now()}`,
      password: 'logout',
    };
    createUserViaApi(user);

    cy.login(user.username, user.password);

    // Use the custom XState logout command
    cy.logoutByXstate();

    // Should be redirected to sign‑in
    cy.url().should('include', '/signin');

    // Side‑nav should no longer show the username
    cy.getBySel('sidenav-username').should('not.exist');
  });

  // ------------------------------------------------------------------
  // Protected route access
  // ------------------------------------------------------------------
  it('should redirect unauthenticated users from protected routes', () => {
    cy.visit('/transactions');

    // Should be redirected to sign‑in
    cy.url().should('include', '/signin');
  });
});
