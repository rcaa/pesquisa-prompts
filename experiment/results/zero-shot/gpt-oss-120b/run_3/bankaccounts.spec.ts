/// <reference types="cypress" />

/**
 * Cypress acceptance tests for the Bank Accounts feature.
 *
 * The tests cover:
 *  - Listing existing bank accounts
 *  - Empty state handling
 *  - Creating a new bank account (including form validation)
 *  - Soft‑deleting a bank account
 *
 * The project provides custom commands:
 *   - cy.login(username, password)
 *   - cy.loginByApi(username, password)
 *   - cy.getBySel(selector)
 *   - cy.getBySelLike(selector)
 *   - cy.database(operation, entity, query, logTask?)
 *
 * The backend API is mounted at Cypress.env('apiUrl') (http://localhost:3001).
 */

describe('Bank Accounts UI', () => {
  const username = 'testuser'; // default seeded user
  const password = Cypress.env('defaultPassword');

  /**
   * Seed the database before the whole suite runs.
   * This ensures a clean state for each test.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Log in via API (fast) and preserve the session cookie for UI tests.
   */
  beforeEach(() => {
    cy.loginByApi(username, password).then((resp) => {
      // The login request sets the auth cookie; preserve it for subsequent UI navigation.
      expect(resp.status).to.eq(200);
    });
  });

  /**
   * Helper to fetch bank accounts for the current user directly from the DB.
   */
  const fetchUserBankAccounts = () => {
    return cy
      .database('find', 'bankAccounts', { userId: username })
      .then((account) => account);
  };

  context('Listing bank accounts', () => {
    it('should display a list of bank accounts for the logged‑in user', () => {
      cy.visit('/bankaccounts');

      // Ensure the list container is rendered
      cy.getBySel('bankaccount-list').should('exist');

      // At least one account should be present (seeded data)
      cy.get('[data-test^=bankaccount-list-item-]')
        .its('length')
        .should('be.gte', 1);
    });
  });

  context('Empty state', () => {
    /**
     * Remove all bank accounts for the test user via the API.
     * The DELETE endpoint soft‑deletes the account.
     */
    const deleteAllAccounts = () => {
      cy.request({
        method: 'GET',
        url: `${Cypress.env('apiUrl')}/bankAccounts`,
        failOnStatusCode: false,
      }).then((res) => {
        const accounts: Array<{ id: string }> = res.body.results;
        accounts.forEach((acc) => {
          cy.request({
            method: 'DELETE',
            url: `${Cypress.env('apiUrl')}/bankAccounts/${acc.id}`,
            failOnStatusCode: false,
          });
        });
      });
    };

    beforeEach(() => {
      deleteAllAccounts();
    });

    it('should show the empty list UI when no accounts exist', () => {
      cy.visit('/bankaccounts');

      // The list should not be present
      cy.getBySel('bankaccount-list').should('not.exist');

      // Empty list header should be visible
      cy.getBySel('empty-list-header')
        .should('be.visible')
        .and('contain', 'No Bank Accounts');
    });
  });

  context('Creating a bank account', () => {
    const validBank = {
      bankName: 'Cypress Bank',
      routingNumber: '123456789',
      accountNumber: '1234567890',
    };

    it('should allow a user to create a new bank account', () => {
      cy.visit('/bankaccounts');

      // Open the creation form
      cy.getBySel('bankaccount-new').click();

      // Fill out the form
      cy.getBySel('bankaccount-bankName-input')
        .type(validBank.bankName)
        .should('have.value', validBank.bankName);
      cy.getBySel('bankaccount-routingNumber-input')
        .type(validBank.routingNumber)
        .should('have.value', validBank.routingNumber);
      cy.getBySel('bankaccount-accountNumber-input')
        .type(validBank.accountNumber)
        .should('have.value', validBank.accountNumber);

      // Submit
      cy.getBySel('bankaccount-submit').click();

      // After successful creation we are redirected back to the list
      cy.url().should('include', '/bankaccounts');

      // The new account should appear in the list
      cy.get('[data-test^=bankaccount-list-item-]')
        .contains(validBank.bankName)
        .should('be.visible');
    });

    it('should display validation errors for invalid input', () => {
      cy.visit('/bankaccounts');
      cy.getBySel('bankaccount-new').click();

      // Bank name too short
      cy.getBySel('bankaccount-bankName-input')
        .type('AB')
        .blur();
      cy.contains('Must contain at least 5 characters').should('be.visible');

      // Routing number wrong length
      cy.getBySel('bankaccount-routingNumber-input')
        .type('123')
        .blur();
      cy.contains('Must contain a valid routing number').should('be.visible');

      // Account number too short
      cy.getBySel('bankaccount-accountNumber-input')
        .type('123')
        .blur();
      cy.contains('Must contain at least 9 digits').should('be.visible');

      // Submit button must stay disabled
      cy.getBySel('bankaccount-submit').should('be.disabled');
    });
  });

  context('Deleting a bank account', () => {
    let accountId: string;
    const bankName = 'Delete Me Bank';

    beforeEach(() => {
      // Ensure there is at least one known account to delete
      cy.request({
        method: 'POST',
        url: `${Cypress.env('apiUrl')}/bankAccounts`,
        body: {
          userId: username,
          bankName,
          routingNumber: '987654321',
          accountNumber: '111222333',
        },
        failOnStatusCode: false,
      }).then((resp) => {
        accountId = resp.body.account.id;
      });
    });

    it('should soft‑delete a bank account and reflect the UI change', () => {
      cy.visit('/bankaccounts');

      // Find the newly created account in the list
      cy.get(`[data-test=bankaccount-list-item-${accountId}]`).as('targetItem');

      // Verify the delete button exists
      cy.get('@targetItem')
        .find('[data-test=bankaccount-delete]')
        .should('be.visible')
        .click();

      // After deletion the UI should show "(Deleted)" and hide the delete button
      cy.get('@targetItem')
        .contains('(Deleted)')
        .should('be.visible');

      cy.get('@targetItem')
        .find('[data-test=bankaccount-delete]')
        .should('not.exist');
    });
  });
});
