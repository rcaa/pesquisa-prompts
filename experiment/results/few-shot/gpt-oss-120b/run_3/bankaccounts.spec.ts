/// <reference types="cypress" />

/**
 * Cypress Real World App – Bank Accounts UI tests
 *
 * Covers:
 *  • Listing bank accounts
 *  • Creating a bank account (happy path)
 *  • Form validation & disabled submit button
 *  • Soft‑deleting a bank account
 *  • Empty state (no bank accounts)
 *
 * Uses the project's custom commands:
 *  - cy.loginByXstate()
 *  - cy.getBySel() / cy.getBySelLike()
 *  - cy.task('db:seed')
 *
 * Cypress version: 5.4.0
 */

describe('Bank Accounts Feature', () => {
  const username = 'demo'; // default seeded user
  const password = Cypress.env('defaultPassword');

  // Network stubs used across the suite
  const routes = () => {
    cy.server();
    cy.route('GET', '/bankAccounts*').as('fetchBankAccounts');
    cy.route('POST', '/bankAccounts').as('createBankAccount');
    cy.route('DELETE', '/bankAccounts/*').as('deleteBankAccount');
  };

  // Helper – recursively delete every visible bank account
  const deleteAllBankAccounts = () => {
    cy.get('body').then($body => {
      if ($body.find('[data-test=bankaccount-delete]').length) {
        cy.get('[data-test=bankaccount-delete]').first().click();
        cy.wait('@deleteBankAccount');
        // the service refetches the list after a delete
        cy.wait('@fetchBankAccounts');
        // recurse until no delete buttons remain
        deleteAllBankAccounts();
      }
    });
  };

  beforeEach(() => {
    // Reset DB to a known state
    cy.task('db:seed');

    // Authenticate via XState (fast, no UI)
    cy.loginByXstate(username, password);

    // Set up route aliases
    routes();

    // Navigate to the bank accounts page
    cy.visit('/bankaccounts');

    // Ensure the initial fetch has completed
    cy.wait('@fetchBankAccounts');
  });

  it('displays a list of bank accounts for the authenticated user', () => {
    cy.getBySelLike('bankaccount-list-item-')
      .should('have.length.greaterThan', 0)
      .each($item => {
        cy.wrap($item)
          .should('contain.attr', 'data-test')
          .and('match', /bankaccount-list-item-/);
      });
  });

  it('creates a new bank account with valid data', () => {
    const newBank = {
      bankName: 'Cypress Savings',
      routingNumber: '123456789',
      accountNumber: '1234567890',
    };

    // Open the creation form
    cy.getBySel('bankaccount-new').click();

    // Fill the form
    cy.getBySel('bankaccount-bankName-input')
      .type(newBank.bankName)
      .should('have.value', newBank.bankName);
    cy.getBySel('bankaccount-routingNumber-input')
      .type(newBank.routingNumber)
      .should('have.value', newBank.routingNumber);
    cy.getBySel('bankaccount-accountNumber-input')
      .type(newBank.accountNumber)
      .should('have.value', newBank.accountNumber);

    // Submit
    cy.getBySel('bankaccount-submit').click();

    // Wait for the POST request
    cy.wait('@createBankAccount')
      .its('status')
      .should('eq', 200);

    // After creation the UI redirects back to the list – wait for the refetch
    cy.wait('@fetchBankAccounts');

    // Verify the newly created account appears in the list
    cy.getBySelLike('bankaccount-list-item-')
      .should('contain', newBank.bankName);
  });

  it('prevents submission when the form is invalid and shows validation feedback', () => {
    // Open the creation form
    cy.getBySel('bankaccount-new').click();

    // Initially the submit button is disabled
    cy.getBySel('bankaccount-submit').should('be.disabled');

    // Enter an invalid routing number (8 digits instead of 9)
    cy.getBySel('bankaccount-routingNumber-input')
      .type('12345678')
      .blur();

    // The helper text from Yup validation should be visible
    cy.get('[data-test=routingNumber-input]') // fallback selector for the error element
      .parent()
      .find('p')
      .should('be.visible')
      .and('contain', 'Must contain a valid routing number');

    // Submit button must still be disabled
    cy.getBySel('bankaccount-submit').should('be.disabled');

    // Fix the routing number and leave bank name empty (required)
    cy.getBySel('bankaccount-routingNumber-input')
      .clear()
      .type('123456789')
      .blur();

    cy.getBySel('bankaccount-bankName-input')
      .focus()
      .blur();

    // Bank name error should appear
    cy.get('[data-test=bankaccount-bankName-input]')
      .parent()
      .find('p')
      .should('be.visible')
      .and('contain', 'Enter a bank name');

    // Submit remains disabled
    cy.getBySel('bankaccount-submit').should('be.disabled');
  });

  it('soft‑deletes a bank account and marks it as deleted', () => {
    // Ensure at least one account exists
    cy.getBySelLike('bankaccount-list-item-')
      .first()
      .as('firstItem');

    // Click the delete button for the first item
    cy.get('@firstItem')
      .find('[data-test=bankaccount-delete]')
      .click();

    // Wait for the DELETE request
    cy.wait('@deleteBankAccount')
      .its('status')
      .should('eq', 200);

    // Wait for the list to refresh
    cy.wait('@fetchBankAccounts');

    // The item should now display "(Deleted)" and no delete button
    cy.get('@firstItem')
      .should('contain', '(Deleted)')
      .find('[data-test=bankaccount-delete]')
      .should('not.exist');
  });

  it('shows the empty state when the user has no bank accounts', () => {
    // Remove every existing bank account
    deleteAllBankAccounts();

    // After all deletions the service refetches – wait for it
    cy.wait('@fetchBankAccounts');

    // The EmptyList component should be visible
    cy.getBySel('empty-list-header')
      .should('be.visible')
      .and('contain', 'No Bank Accounts');

    // No list should be rendered
    cy.getBySel('bankaccount-list').should('not.exist');
  });
});
