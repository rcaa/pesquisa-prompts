/// <reference types="cypress" />

// cypress/tests/ui/bankaccounts.spec.ts
// Cypress acceptance tests for the Bank Accounts feature
// Requires Cypress 5.4.0 and the custom commands defined in cypress/support/commands.ts

describe('Bank Accounts', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword');

  // Seed the database once before the entire suite
  before(() => {
    cy.task('db:seed');
  });

  // Login before each test
  beforeEach(() => {
    cy.login('user1', defaultPassword);
  });

  // Helper to delete all bank accounts for the current user
  const deleteAllAccounts = () => {
    cy.database('find', 'bankAccounts', { userId: 'user1' }).then((accounts: any[]) => {
      accounts.forEach((acc) => {
        cy.request('DELETE', `${apiUrl}/bankAccounts/${acc.id}`);
      });
    });
  };

  it('should list existing bank accounts', () => {
    cy.visit('/bankaccounts');

    // Wait for the list to load
    cy.getBySel('bankaccount-list').should('be.visible');

    // Assert that at least one account is displayed
    cy.getBySelLike('bankaccount-list-item-').should('have.length.greaterThan', 0);

    // Verify that each list item contains the bank name
    cy.getBySelLike('bankaccount-list-item-').each(($el) => {
      cy.wrap($el).find('Typography').should('contain.text', 'Bank');
    });
  });

  it('should create a new bank account', () => {
    cy.visit('/bankaccounts');

    // Click the "Create" button
    cy.getBySel('bankaccount-new').click();

    // The form should be visible
    cy.getBySel('bankaccount-form').should('be.visible');

    // Fill in the form
    cy.getBySel('bankaccount-bankName-input').type('First National Bank');
    cy.getBySel('bankaccount-routingNumber-input').type('123456789');
    cy.getBySel('bankaccount-accountNumber-input').type('9876543210');

    // Submit the form
    cy.getBySel('bankaccount-submit').click();

    // After submission, we should be redirected back to the list
    cy.url().should('include', '/bankaccounts');

    // The new account should appear in the list
    cy.getBySelLike('bankaccount-list-item-')
      .contains('First National Bank')
      .should('be.visible');
  });

  it('should validate the bank account form', () => {
    cy.visit('/bankaccounts');

    // Click the "Create" button
    cy.getBySel('bankaccount-new').click();

    // Submit the empty form
    cy.getBySel('bankaccount-submit').click();

    // Validation errors should appear
    cy.getBySel('bankaccount-bankName-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Enter a bank name');

    cy.getBySel('bankaccount-routingNumber-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Enter a valid bank routing number');

    cy.getBySel('bankaccount-accountNumber-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Enter a valid bank account number');

    // The submit button should remain disabled
    cy.getBySel('bankaccount-submit').should('be.disabled');
  });

  it('should soft‑delete a bank account', () => {
    cy.visit('/bankaccounts');

    // Ensure there is at least one account to delete
    cy.getBySelLike('bankaccount-list-item-').then(($items) => {
      if ($items.length === 0) {
        // Create one if none exist
        cy.getBySel('bankaccount-new').click();
        cy.getBySel('bankaccount-bankName-input').type('Delete Test Bank');
        cy.getBySel('bankaccount-routingNumber-input').type('111111111');
        cy.getBySel('bankaccount-accountNumber-input').type('2222222222');
        cy.getBySel('bankaccount-submit').click();
        cy.url().should('include', '/bankaccounts');
      }
    });

    // Grab the first account's id from the data-test attribute
    cy.getBySelLike('bankaccount-list-item-')
      .first()
      .invoke('attr', 'data-test')
      .then((dataTest) => {
        const idMatch = dataTest?.match(/bankaccount-list-item-(\w+)/);
        const accountId = idMatch ? idMatch[1] : null;
        expect(accountId).to.not.be.null;

        // Click the delete button
        cy.getBySel('bankaccount-delete').first().click();

        // The account should now show "(Deleted)" and no longer have a delete button
        cy.getBySel(`bankaccount-list-item-${accountId}`)
          .contains('(Deleted)')
          .should('be.visible');

        cy.getBySel(`bankaccount-list-item-${accountId}`)
          .find('[data-test="bankaccount-delete"]')
          .should('not.exist');
      });
  });

  it('should display an empty list when no accounts exist', () => {
    // Delete all accounts for the current user
    deleteAllAccounts();

    cy.visit('/bankaccounts');

    // The empty list component should be visible
    cy.getBySel('empty-list-header')
      .contains('No Bank Accounts')
      .should('be.visible');

    // No list items should be present
    cy.getBySelLike('bankaccount-list-item-').should('not.exist');
  });
});
