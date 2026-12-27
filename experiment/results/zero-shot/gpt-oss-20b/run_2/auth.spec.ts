/// <reference types="cypress" />

// cypress/tests/ui/auth.spec.ts
// Cypress Real World App – Authentication acceptance tests

describe('Authentication', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword') || 'password123';

  // Seed the database before each test to ensure a clean state
  beforeEach(() => {
    cy.task('db:seed');
  });

  // Helper to create a new user via the UI
  const createUser = (user: {
    firstName: string;
    lastName: string;
    username: string;
    password: string;
  }) => {
    cy.visit('/signup');
    cy.getBySel('signup-first-name').type(user.firstName);
    cy.getBySel('signup-last-name').type(user.lastName);
    cy.getBySel('signup-username').type(user.username);
    cy.getBySel('signup-password').type(user.password);
    cy.getBySel('signup-confirmPassword').type(user.password);
    cy.getBySel('signup-submit').click();
  };

  it('should allow a user to sign up successfully', () => {
    const user = {
      firstName: 'John',
      lastName: 'Doe',
      username: 'john.doe',
      password: 'secret123',
    };

    createUser(user);

    // After successful sign up the user should be redirected to the dashboard
    cy.url().should('eq', `${Cypress.config('baseUrl')}/`);
    cy.getBySel('sidenav-username').should('contain', user.username);
    cy.percySnapshot('Sign Up Success');
  });

  it('should show validation errors on sign up form', () => {
    cy.visit('/signup');

    // Submit empty form
    cy.getBySel('signup-submit').click();

    // Check required field errors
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

    // Password mismatch
    cy.getBySel('signup-password').type('abc');
    cy.getBySel('signup-confirmPassword').type('def');
    cy.getBySel('signup-submit').click();
    cy.getBySel('signup-confirmPassword')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Password does not match');

    cy.percySnapshot('Sign Up Validation Errors');
  });

  it('should allow a user to sign in successfully', () => {
    // First create a user via API to avoid UI signup
    cy.request('POST', `${apiUrl}/users`, {
      firstName: 'Alice',
      lastName: 'Smith',
      username: 'alice.smith',
      password: defaultPassword,
    });

    cy.login('alice.smith', defaultPassword);

    // Verify redirection to home and presence of user name
    cy.url().should('eq', `${Cypress.config('baseUrl')}/`);
    cy.getBySel('sidenav-username').should('contain', 'alice.smith');
    cy.percySnapshot('Sign In Success');
  });

  it('should show error message on invalid sign in', () => {
    cy.visit('/signin');
    cy.getBySel('signin-username').type('nonexistent');
    cy.getBySel('signin-password').type('wrongpass');
    cy.getBySel('signin-submit').click();

    cy.getBySel('signin-error')
      .should('be.visible')
      .and('contain', 'Incorrect username or password.');
    cy.percySnapshot('Sign In Error');
  });

  it('should persist session across page refresh', () => {
    // Create and sign in a user
    cy.request('POST', `${apiUrl}/users`, {
      firstName: 'Bob',
      lastName: 'Brown',
      username: 'bob.brown',
      password: defaultPassword,
    });

    cy.login('bob.brown', defaultPassword);

    // Refresh the page
    cy.reload();

    // User should still be authenticated
    cy.url().should('eq', `${Cypress.config('baseUrl')}/`);
    cy.getBySel('sidenav-username').should('contain', 'bob.brown');
    cy.percySnapshot('Session Persistence');
  });

  it('should log out the user and redirect to sign in', () => {
    // Create and sign in a user
    cy.request('POST', `${apiUrl}/users`, {
      firstName: 'Carol',
      lastName: 'White',
      username: 'carol.white',
      password: defaultPassword,
    });

    cy.login('carol.white', defaultPassword);

    // Perform logout via XState command
    cy.logoutByXstate();

    // Should be redirected to sign in page
    cy.url().should('eq', `${Cypress.config('baseUrl')}/signin`);
    cy.getBySel('signin-username').should('be.visible');
    cy.percySnapshot('Sign Out');
  });

  it('should redirect unauthenticated user to sign in when accessing protected route', () => {
    // Ensure no user is logged in
    cy.logoutByXstate();

    // Attempt to visit a protected route (e.g., dashboard)
    cy.visit('/');
    cy.url().should('eq', `${Cypress.config('baseUrl')}/signin`);
    cy.getBySel('signin-username').should('be.visible');
    cy.percySnapshot('Unauthenticated Redirect');
  });

  it('should allow switching between users', () => {
    // Create two users
    cy.request('POST', `${apiUrl}/users`, {
      firstName: 'Dave',
      lastName: 'Lee',
      username: 'dave.lee',
      password: defaultPassword,
    });
    cy.request('POST', `${apiUrl}/users`, {
      firstName: 'Eve',
      lastName: 'Kim',
      username: 'eve.kim',
      password: defaultPassword,
    });

    // Sign in as first user
    cy.login('dave.lee', defaultPassword);
    cy.getBySel('sidenav-username').should('contain', 'dave.lee');

    // Switch to second user
    cy.switchUser('eve.kim');

    // Verify UI reflects second user
    cy.getBySel('sidenav-username').should('contain', 'eve.kim');
    cy.percySnapshot('Switch User');
  });
});
