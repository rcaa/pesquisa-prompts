/// <reference types="cypress" />

// cypress/tests/ui/bankaccounts.spec.ts
// Acceptance tests for the Bank Accounts feature

describe('Bank Accounts', () => {
  const user = { username: 'user1', password: 'password' };

  // Seed the database once before all tests
  before(() => {
    cy.task('db:seed');
  });

  // Login before each test
  beforeEach(() => {
    cy.login(user.username, user.password);
  });

  /**
   * Helper to delete all bank accounts for the current user via the UI
   */
  const deleteAllAccounts = () => {
    cy.database('find', 'bankAccounts', { userId: 1 }).then((accounts) => {
      accounts.forEach((account: any) => {
        cy.getBySel(`bankaccount-list-item-${account.id}`)
          .within(() => {
            cy.getBySel('bankaccount-delete').click();
          })
          .then(() => {
            // Wait for the soft‑delete to propagate
            cy.wait(200);
          });
      });
    });
  };

  it('shows an empty list when the user has no bank accounts', () => {
    deleteAllAccounts();

    cy.visit('/bankaccounts');
    cy.getBySel('empty-list-header')
      .should('be.visible')
      .and('contain.text', 'No Bank Accounts');
  });

  it('allows the user to create a new bank account', () => {
    // Ensure we start from a clean state
    deleteAllAccounts();

    cy.visit('/bankaccounts');
    cy.getBySel('bankaccount-new').click();

    // Intercept the POST request to /bankAccounts
    cy.server();
    cy.route('POST', '/bankAccounts').as('createBankAccount');

    // Fill the form
    cy.getBySel('bankaccount-bankName-input').type('First Bank');
    cy.getBySel('bankaccount-routingNumber-input').type('123456789');
    cy.getBySel('bankaccount-accountNumber-input').type('9876543210');

    // Submit
    cy.getBySel('bankaccount-submit').should('not.be.disabled').click();

    // Wait for the API call
    cy.wait('@createBankAccount').its('status').should('eq', 200);

    // Verify the new account appears in the list
    cy.getBySel('bankaccount-list-item-').should('have.length', 1);
    cy.getBySel('bankaccount-list-item-')
      .first()
      .within(() => {
        cy.contains('First Bank');
      });
  });

  it('validates the bank account form fields', () => {
    cy.visit('/bankaccounts/new');

    // Intercept the POST request to /bankAccounts
    cy.server();
    cy.route('POST', '/bankAccounts').as('createBankAccount');

    // Submit empty form
    cy.getBySel('bankaccount-submit').should('be.disabled');

    // Enter invalid routing number (too short)
    cy.getBySel('bankaccount-routingNumber-input').type('123');
    cy.getBySel('bankaccount-routingNumber-input')
      .parent()
      .within(() => {
        cy.get('.MuiFormHelperText-root')
          .should('be.visible')
          .and('contain.text', 'Must contain a valid routing number');
      });

    // Enter invalid account number (too short)
    cy.getBySel('bankaccount-accountNumber-input').type('12345');
    cy.getBySel('bankaccount-accountNumber-input')
      .parent()
      .within(() => {
        cy.get('.MuiFormHelperText-root')
          .should('be.visible')
          .and('contain.text', 'Must contain at least 9 digits');
      });

    // Enter a valid bank name
    cy.getBySel('bankaccount-bankName-input').type('Bank');
    cy.getBySel('bankaccount-bankName-input')
      .parent()
      .within(() => {
        cy.get('.MuiFormHelperText-root')
          .should('be.visible')
          .and('contain.text', 'Must contain at least 5 characters');
      });

    // Now fill all fields correctly
    cy.getBySel('bankaccount-bankName-input').clear().type('First Bank');
    cy.getBySel('bankaccount-routingNumber-input').clear().type('123456789');
    cy.getBySel('bankaccount-accountNumber-input').clear().type('9876543210');

    // Submit should now be enabled
    cy.getBySel('bankaccount-submit').should('not.be.disabled').click();

    // Wait for the API call
    cy.wait('@createBankAccount').its('status').should('eq', 200);

    // Verify the new account appears
    cy.getBySel('bankaccount-list-item-').should('have.length', 1);
  });

  it('soft‑deletes a bank account and updates the UI', () => {
    // Ensure there is at least one account
    deleteAllAccounts();
    cy.visit('/bankaccounts');
    cy.getBySel('bankaccount-new').click();

    cy.server();
    cy.route('POST', '/bankAccounts').as('createBankAccount');

    cy.getBySel('bankaccount-bankName-input').type('Delete Me Bank');
    cy.getBySel('bankaccount-routingNumber-input').type('123456789');
    cy.getBySel('bankaccount-accountNumber-input').type('9876543210');
    cy.getBySel('bankaccount-submit').click();
    cy.wait('@createBankAccount');

    // Now delete the account
    cy.getBySel('bankaccount-delete').click();

    // The account should now show "(Deleted)" and no delete button
    cy.getBySel('bankaccount-list-item-')
      .first()
      .within(() => {
        cy.contains('(Deleted)');
        cy.getBySel('bankaccount-delete').should('not.exist');
      });
  });

  it('shows onboarding message when no bank accounts exist', () => {
    deleteAllAccounts();

    cy.visit('/bankaccounts');
    cy.getBySel('empty-list-header')
      .should('be.visible')
      .and('contain.text', 'No Bank Accounts');

    // The empty list component should render its children if provided
    // (not used in this app, but we test that the component exists)
    cy.getBySel('empty-list-children').should('exist');
  });
});
