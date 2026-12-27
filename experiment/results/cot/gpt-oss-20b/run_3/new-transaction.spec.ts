/// <reference types="cypress" />

// cypress/tests/ui/new-transaction.spec.ts
// Cypress 5.4.0 – TypeScript test suite for the New Transaction feature

describe('New Transaction', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword');

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  const seedDatabase = () => cy.task('db:seed');
  const login = (username: string) =>
    cy.loginByApi(username, defaultPassword).then((res) => {
      // Persist the cookie so that the UI is authenticated
      cy.setCookie('token', res.body.token);
    });

  // ------------------------------------------------------------------
  // Test data
  // ------------------------------------------------------------------
  const userA = 'user1'; // seeded user
  const userB = 'user2'; // another seeded user

  // ------------------------------------------------------------------
  // Setup
  // ------------------------------------------------------------------
  beforeEach(() => {
    // Reset the database and log in as userA
    seedDatabase();
    login(userA);
    // Go to the New Transaction page
    cy.visit('/transaction/new');
  });

  // ------------------------------------------------------------------
  // Tests
  // ------------------------------------------------------------------
  it('should allow a user to create a payment transaction', () => {
    // Search for userB
    cy.getBySel('user-list-search-input').type(userB);
    cy.getBySel(`user-list-item-${userB}`).should('be.visible').click();

    // Fill the form
    cy.getBySel('transaction-create-amount-input')
      .type('50')
      .should('have.value', '50');
    cy.getBySel('transaction-create-description-input')
      .type('Payment for lunch')
      .should('have.value', 'Payment for lunch');

    // Submit as payment
    cy.getBySel('transaction-create-submit-payment').click();

    // Verify success snackbar
    cy.get('.MuiSnackbar-root')
      .should('be.visible')
      .and('contain.text', 'Transaction Submitted!');

    // Return to transaction list
    cy.getBySel('new-transaction-return-to-transactions').click();

    // Verify the new transaction appears in the list
    cy.getBySelLike('transaction-item')
      .should('contain.text', 'Payment')
      .and('contain.text', '50')
      .and('contain.text', 'Payment for lunch');
  });

  it('should allow a user to create a request transaction', () => {
    // Search for userB
    cy.getBySel('user-list-search-input').type(userB);
    cy.getBySel(`user-list-item-${userB}`).should('be.visible').click();

    // Fill the form
    cy.getBySel('transaction-create-amount-input')
      .type('75')
      .should('have.value', '75');
    cy.getBySel('transaction-create-description-input')
      .type('Request for coffee')
      .should('have.value', 'Request for coffee');

    // Submit as request
    cy.getBySel('transaction-create-submit-request').click();

    // Verify success snackbar
    cy.get('.MuiSnackbar-root')
      .should('be.visible')
      .and('contain.text', 'Transaction Submitted!');

    // Return to transaction list
    cy.getBySel('new-transaction-return-to-transactions').click();

    // Verify the new transaction appears in the list
    cy.getBySelLike('transaction-item')
      .should('contain.text', 'Request')
      .and('contain.text', '75')
      .and('contain.text', 'Request for coffee');
  });

  it('should show validation errors when required fields are missing', () => {
    // Search for userB
    cy.getBySel('user-list-search-input').type(userB);
    cy.getBySel(`user-list-item-${userB}`).should('be.visible').click();

    // Leave amount empty and submit
    cy.getBySel('transaction-create-description-input')
      .type('Missing amount')
      .should('have.value', 'Missing amount');
    cy.getBySel('transaction-create-submit-payment').click();

    // Expect validation error for amount
    cy.getBySel('transaction-create-amount-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Please enter a valid amount');

    // Now leave description empty and submit
    cy.getBySel('transaction-create-amount-input')
      .clear()
      .type('30')
      .should('have.value', '30');
    cy.getBySel('transaction-create-description-input')
      .clear()
      .should('have.value', '');
    cy.getBySel('transaction-create-submit-payment').click();

    // Expect validation error for description
    cy.getBySel('transaction-create-description-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Please enter a note');
  });

  it('should filter the user list as the search query changes', () => {
    // Initially, all users are shown
