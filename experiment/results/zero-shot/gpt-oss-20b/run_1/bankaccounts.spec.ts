/// <reference types="cypress" />

// cypress/tests/ui/bankaccounts.spec.ts
// Acceptance tests for the Bank Accounts feature

describe('Bank Accounts', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword');

  // Helper to create a bank account via UI
  const createBankAccount = (bankName: string, routingNumber: string, accountNumber: string) => {
    cy.getBySel('bankaccount-new').click();
    cy.getBySel('bankaccount-form').within(() => {
      cy.getBySel('bankaccount-bankName-input').type(bankName);
      cy.getBySel('bankaccount-routingNumber-input').type(routingNumber);
      cy.getBySel('bankaccount-accountNumber-input').type(accountNumber);
      cy.getBySel('bankaccount-submit').click();
    });
  };

  beforeEach(() => {
    // Seed the database and login as the default user
    cy.task('db:seed');
    cy.login('testuser', defaultPassword);
  });

  it('should display a list of bank accounts for the logged in user', () => {
    cy.visit('/bankaccounts');
    cy.getBySel('bankaccount-list').should('be.visible');
    cy.getBySelLike('bankaccount-list-item-').should('have.length.greaterThan', 0);
    cy.percySnapshot('Bank Accounts - List');
  });

  it('should allow creating a new bank account with valid data', () => {
    const bankName = 'First National Bank';
    const routingNumber = '123456789';
    const accountNumber = '9876543210';

    createBankAccount(bankName, routingNumber, accountNumber);

    // After creation, we should be redirected back to the list
    cy.url().should('include', '/bankaccounts');
    cy.getBySel('bankaccount-list').should('be.visible');
    cy.getBySelLike('bankaccount-list-item-').should('contain.text', bankName);
    cy.percySnapshot('Bank Accounts - After Create');
  });

  it('should show validation errors for invalid form inputs', () => {
    cy.getBySel('bankaccount-new').click();

    // Leave all fields empty and submit
    cy.getBySel('bankaccount-submit').click();

    // Validation messages should appear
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

    // Provide invalid routing number length
    cy.getBySel('bankaccount-routingNumber-input').clear().type('123');
    cy.getBySel('bankaccount-submit').click();
    cy.getBySel('bankaccount-routingNumber-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Must contain a valid routing number');

    // Provide too short account number
    cy.getBySel('bankaccount-accountNumber-input').clear().type('12345');
    cy.getBySel('bankaccount-submit').click();
    cy.getBySel('bankaccount-accountNumber-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Must contain at least 9 digits');
  });

  it('should soft delete a bank account and hide it from the list', () => {
    // Assume at least one account exists
    cy.getBySelLike('bankaccount-list-item-').first().as('firstAccount');

    cy.get('@firstAccount')
      .find('[data-test="bankaccount-delete"]')
      .click();

    // Confirm deletion (if any confirmation dialog appears)
    // For this app, deletion is immediate

    // The account should no longer appear in the list
    cy.get('@firstAccount').should('not.exist');

    // The deleted account should still be present in the backend (soft delete)
    cy.database('find', 'bankAccounts', { isDeleted: true }).then((results) => {
      expect(results).to.have.length.greaterThan(0);
    });

    cy.percySnapshot('Bank Accounts - After Delete');
  });

  it('should show an empty list message when the user has no bank accounts', () => {
    // Delete all accounts for the current user
    cy.database('find', 'bankAccounts', { userId: Cypress.env('userId') }).then((accounts) => {
      accounts.forEach((acc: any) => {
        cy.request('DELETE', `${apiUrl}/bankAccounts/${acc.id}`);
      });
    });

    cy.visit('/bankaccounts');
    cy.getBySel('empty-list-header').should('contain.text', 'No Bank Accounts');
    cy.getBySel('empty-list-children').should('be.visible');
    cy.percySnapshot('Bank Accounts - Empty');
  });

  it('should allow onboarding a new user with no bank accounts', () => {
    // Create a new user via API
    const newUsername = `user${Date.now()}`;
    cy.request('POST', `${apiUrl}/users`, {
      username: newUsername,
      password: defaultPassword,
    }).then((res) => {
      expect(res.status).to.eq(200);
    });

    // Login as the new user
    cy.login(newUsername, defaultPassword);

    // Onboarding screen should show a prompt to create a bank account
    cy.getBySel('bankaccount-new').should('be.visible');
    cy.getBySel('empty-list-header').should('contain.text', 'No Bank Accounts');

    // Create a bank account during onboarding
    createBankAccount('Onboarding Bank', '111222333', '1234567890');

    // After creation, the list should display the new account
    cy.getBySelLike('bankaccount-list-item-').should('contain.text', 'Onboarding Bank');
    cy.percySnapshot('Bank Accounts - Onboarding Complete');
  });
});
