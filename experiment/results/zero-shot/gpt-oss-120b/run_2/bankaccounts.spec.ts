/// <reference types="cypress" />

/**
 * Cypress acceptance tests for the Bank Accounts feature.
 *
 * The tests cover:
 *  - Listing existing bank accounts
 *  - Creating a new bank account (happy path)
 *  - Form validation (required fields & format)
 *  - Soft‑deleting a bank account
 *  - Empty state after all accounts are removed
 *
 * The project provides custom commands:
 *   - cy.login(username, password)
 *   - cy.getBySel(selector)
 *   - cy.getBySelLike(selector)
 *   - cy.task('db:seed')
 *   - cy.task('filter:database', { entity, query })
 *
 * All selectors are based on the `data-test` attributes used in the UI components.
 */

import { faker } from '@faker-js/faker';

describe('Bank Accounts', () => {
  const username = 'testuser';
  const password = Cypress.env('defaultPassword');

  /**
   * Seed the database once before the whole suite runs.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Log in before each test and navigate to the bank accounts page.
   */
  beforeEach(() => {
    cy.login(username, password);
    cy.visit('/bankaccounts');
    // Ensure the list skeleton is gone before we start asserting.
    cy.getBySel('list-skeleton').should('not.be.visible');
  });

  /**
   * Helper to generate a valid bank account payload.
   */
  const generateBankAccount = () => ({
    bankName: faker.company.companyName(),
    routingNumber: faker.finance.routingNumber().slice(0, 9), // exactly 9 digits
    accountNumber: faker.finance.account(10), // 10‑digit account number
  });

  it('should display a list of existing bank accounts', () => {
    // The seeded user has at least one account.
    cy.getBySel('bankaccount-list')
      .should('exist')
      .within(() => {
        cy.getBySelLike('bankaccount-list-item-')
          .should('have.length.greaterThan', 0);
      });
  });

  it('should create a new bank account and display it in the list', () => {
    const newAccount = generateBankAccount();

    // Open the creation form.
    cy.getBySel('bankaccount-new').click();

    // Fill the form.
    cy.getBySel('bankaccount-bankName-input')
      .type(newAccount.bankName)
      .should('have.value', newAccount.bankName);

    cy.getBySel('bankaccount-routingNumber-input')
      .type(newAccount.routingNumber)
      .should('have.value', newAccount.routingNumber);

    cy.getBySel('bankaccount-accountNumber-input')
      .type(newAccount.accountNumber)
      .should('have.value', newAccount.accountNumber);

    // Submit.
    cy.getBySel('bankaccount-submit')
      .should('not.be.disabled')
      .click();

    // After redirect we should see the new account in the list.
    cy.getBySel('bankaccount-list')
      .should('exist')
      .within(() => {
        cy.contains(newAccount.bankName).should('be.visible');
      });
  });

  it('should validate the bank account form fields', () => {
    // Open the creation form.
    cy.getBySel('bankaccount-new').click();

    // Attempt to submit an empty form – button must stay disabled.
    cy.getBySel('bankaccount-submit').should('be.disabled');

    // Bank name: required, min 5 chars.
    cy.getBySel('bankaccount-bankName-input')
      .focus()
      .blur(); // trigger validation
    cy.contains('Enter a bank name').should('be.visible');

    cy.getBySel('bankaccount-bankName-input')
      .type('AB')
      .blur();
    cy.contains('Must contain at least 5 characters').should('be.visible');

    // Routing number: required, exactly 9 chars.
    cy.getBySel('bankaccount-routingNumber-input')
      .focus()
      .blur();
    cy.contains('Enter a valid bank routing number').should('be.visible');

    cy.getBySel('bankaccount-routingNumber-input')
      .type('12345')
      .blur();
    cy.contains('Must contain a valid routing number').should('be.visible');

    // Account number: required, 9‑12 digits.
    cy.getBySel('bankaccount-accountNumber-input')
      .focus()
      .blur();
    cy.contains('Enter a valid bank account number').should('be.visible');

    cy.getBySel('bankaccount-accountNumber-input')
      .type('123')
      .blur();
    cy.contains('Must contain at least 9 digits').should('be.visible');

    // Fill with valid data and ensure the button becomes enabled.
    const valid = generateBankAccount();
    cy.getBySel('bankaccount-bankName-input').clear().type(valid.bankName);
    cy.getBySel('bankaccount-routingNumber-input').clear().type(valid.routingNumber);
    cy.getBySel('bankaccount-accountNumber-input').clear().type(valid.accountNumber);

    cy.getBySel('bankaccount-submit').should('not.be.disabled');
  });

  it('should soft‑delete a bank account and show it as deleted', () => {
    // Ensure at least one account exists.
    cy.getBySelLike('bankaccount-list-item-')
      .first()
      .as('firstItem');

    // Capture the bank name for later verification.
    cy.get('@firstItem')
      .find('Typography')
      .invoke('text')
      .as('bankName');

    // Click delete.
    cy.get('@firstItem')
      .find('[data-test="bankaccount-delete"]')
      .click();

    // The item should now display "(Deleted)" and the delete button should disappear.
    cy.get('@firstItem')
      .should('contain.text', '(Deleted)')
      .within(() => {
        cy.get('[data-test="bankaccount-delete"]').should('not.exist');
      });

    // Verify the UI still shows the item (soft delete) rather than removing it.
    cy.get('@bankName').then((name) => {
      cy.getBySelLike('bankaccount-list-item-')
        .contains(name as string)
        .should('exist');
    });
  });

  it('should display the empty state when no bank accounts remain', () => {
    // Delete all accounts via UI.
    const deleteAll = () => {
      cy.getBySelLike('bankaccount-list-item-')
        .then(($items) => {
          if ($items.length === 0) {
            return;
          }
          // Delete the first visible (non‑deleted) item.
          cy.wrap($items)
            .filter(':contains(":not(.isDeleted)")')
            .first()
            .within(() => {
              cy.get('[data-test="bankaccount-delete"]').click();
            });
          // Wait for UI update before recursing.
          cy.wait(500);
          deleteAll();
        });
    };

    deleteAll();

    // After all deletions the list should be replaced by the EmptyList component.
    cy.getBySel('empty-list-header')
      .should('be.visible')
      .and('contain.text', 'No Bank Accounts');
  });
});
