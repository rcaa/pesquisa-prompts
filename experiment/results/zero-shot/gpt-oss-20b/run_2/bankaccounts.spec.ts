/// <reference types="cypress" />

// cypress/tests/ui/bankaccounts.spec.ts
import { faker } from 'faker';

describe('Bank Accounts Feature', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultUser = { username: 'user1', password: Cypress.env('defaultPassword') };
  const secondUser = { username: 'user2', password: Cypress.env('defaultPassword') };

  before(() => {
    // Seed the database once for all tests
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Ensure a clean state for each test
    cy.login(defaultUser.username, defaultUser.password);
  });

  afterEach(() => {
    cy.logoutByXstate();
  });

  context('Listing Bank Accounts', () => {
    it('shows a list of bank accounts for the logged in user', () => {
      // Create two accounts via API to guarantee presence
      cy.request('POST', `${apiUrl}/bankAccounts`, {
        bankName: 'First Bank',
        routingNumber: '123456789',
        accountNumber: '1234567890',
        userId: defaultUser.username,
      });

      cy.request('POST', `${apiUrl}/bankAccounts`, {
        bankName: 'Second Bank',
        routingNumber: '987654321',
        accountNumber: '0987654321',
        userId: defaultUser.username,
      });

      cy.visit('/bankaccounts');
      cy.getBySel('bankaccount-list').should('be.visible');
      cy.getBySelLike('bankaccount-list-item').should('have.length', 2);
      cy.getBySelLike('bankaccount-list-item').each(($el, index) => {
        cy.wrap($el).find('button[data-test="bankaccount-delete"]').should('be.visible');
      });
    });
  });

  context('Creating a Bank Account', () => {
    it('shows validation errors for empty fields', () => {
      cy.visit('/bankaccounts/new');
      cy.getBySel('bankaccount-submit').should('be.disabled');

      cy.getBySel('bankaccount-bankName-input').type('Bank');
      cy.getBySel('bankaccount-routingNumber-input').type('123');
      cy.getBySel('bankaccount-accountNumber-input').type('12345');

      cy.getBySel('bankaccount-submit').should('be.disabled');

      cy.getBySel('bankaccount-bankName-input').clear().type('Valid Bank');
      cy.getBySel('bankaccount-routingNumber-input').clear().type('12345678'); // 8 digits
      cy.getBySel('bankaccount-accountNumber-input').clear().type('1234567890123'); // 13 digits

      cy.getBySel('bankaccount-submit').should('be.disabled');
    });

    it('creates a new bank account and redirects to list', () => {
      const bankName = faker.company.companyName();
      const routingNumber = faker.finance.routingNumber();
      const accountNumber = faker.finance.account();

      cy.visit('/bankaccounts/new');
      cy.getBySel('bankaccount-bankName-input').type(bankName);
      cy.getBySel('bankaccount-routingNumber-input').type(routingNumber);
      cy.getBySel('bankaccount-accountNumber-input').type(accountNumber);

      cy.getBySel('bankaccount-submit').should('not.be.disabled').click();

      // After submission, should redirect to list
      cy.url().should('include', '/bankaccounts');
      cy.getBySel('bankaccount-list').should('be.visible');
      cy.getBySelLike('bankaccount-list-item').should('contain.text', bankName);
    });
  });

  context('Deleting a Bank Account', () => {
    it('soft deletes a bank account and hides it from the list', () => {
      // Create an account to delete
      cy.request('POST', `${apiUrl}/bankAccounts`, {
        bankName: 'DeleteMe Bank',
        routingNumber: '111111111',
        accountNumber: '1111111111',
        userId: defaultUser.username,
      });

      cy.visit('/bankaccounts');
      cy.getBySelLike('bankaccount-list-item').should('contain.text', 'DeleteMe Bank');

      // Delete the account
      cy.getBySelLike('bankaccount-list-item')
        .contains('DeleteMe Bank')
        .parent()
        .parent()
        .find('button[data-test="bankaccount-delete"]')
        .click();

      // Confirm deletion (assuming immediate removal)
      cy.getBySelLike('bankaccount-list-item').should('not.contain.text', 'DeleteMe Bank');
    });
  });

  context('Empty State & Onboarding', () => {
    it('shows empty list message when user has no accounts', () => {
      // Ensure user has no accounts
      cy.request('DELETE', `${apiUrl}/bankAccounts`, { userId: defaultUser.username });

      cy.visit('/bankaccounts');
      cy.getBySel('empty-list-header').should('contain.text', 'No Bank Accounts');
    });

    it('shows onboarding prompt when no accounts exist', () => {
      // Switch to a new user with no accounts
      cy.switchUser(secondUser.username);

      cy.visit('/bankaccounts');
      cy.getBySel('empty-list-header').should('contain.text', 'No Bank Accounts');
      cy.getBySel('bankaccount-new').should('be.visible');
    });
  });
});
