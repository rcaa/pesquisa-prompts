/// <reference types="cypress" />

/**
 * Cypress Real World App – Bank Accounts feature tests
 *
 * Covers:
 *  • Listing existing bank accounts
 *  • Creating a new bank account (happy path)
 *  • Form validation errors on the create‑bank‑account form
 *  • Soft‑deleting a bank account
 *  • Empty state (no bank accounts)
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *  – cy.loginByXstate()
 *  – cy.getBySel() / cy.getBySelLike()
 *  – cy.database() for direct DB queries via the test‑data API
 */

describe('Bank Accounts', () => {
  const username = 'testuser'; // default seeded user
  const password = Cypress.env('defaultPassword');

  /**
   * Reset DB and log in before each test.
   * The `db:seed` task repopulates the in‑memory DB with the default fixture data.
   */
  beforeEach(() => {
    cy.task('db:seed');
    cy.loginByXstate(username, password);
    // Ensure we start each test on the bank accounts page
    cy.visit('/bankaccounts');
    // Wait for the initial fetch of bank accounts
    cy.server();
    cy.route('GET', '/bankAccounts*').as('fetchBankAccounts');
    cy.wait('@fetchBankAccounts');
  });

  it('lists existing bank accounts for the logged‑in user', () => {
    // At least one account should be rendered
    cy.getBySelLike('bankaccount-list-item-')
      .should('have.length.greaterThan', 0)
      .first()
      .within(() => {
        cy.get('[data-test=bankaccount-delete]').should('be.visible');
      });
  });

  it('creates a new bank account and displays it in the list', () => {
    // Intercept the POST request that creates the account
    cy.server();
    cy.route('POST', '/bankAccounts').as('createBankAccount');

    // Navigate to the creation form
    cy.getBySel('bankaccount-new').click();

    // Fill out the form
    cy.getBySel('bankaccount-bankName-input').type('My Awesome Bank');
    cy.getBySel('bankaccount-routingNumber-input').type('123456789');
    cy.getBySel('bankaccount-accountNumber-input').type('1234567890');

    // Submit
    cy.getBySel('bankaccount-submit').click();

    // Wait for the API call and ensure it succeeded
    cy.wait('@createBankAccount')
      .its('status')
      .should('eq', 200);

    // After successful creation the UI redirects back to the list
    cy.url().should('include', '/bankaccounts');

    // The newly created account should now appear in the list
    cy.getBySelLike('bankaccount-list-item-')
      .contains('My Awesome Bank')
      .should('be.visible');
  });

  it('shows validation errors and disables submit when the form is invalid', () => {
    cy.getBySel('bankaccount-new').click();

    // Submit button should be disabled initially
    cy.getBySel('bankaccount-submit').should('be.disabled');

    // ---- Bank Name validation (min 5 chars) ----
    cy.getBySel('bankaccount-bankName-input')
      .type('Abc')
      .blur();

    cy.getBySel('bankaccount-bankName-input')
      .parent()
      .find('[role="alert"]')
      .should('be.visible')
      .and('contain', 'Must contain at least 5 characters');

    // ---- Routing Number validation (exactly 9 chars) ----
    cy.getBySel('bankaccount-routingNumber-input')
      .type('12345')
      .blur();

    cy.getBySel('bankaccount-routingNumber-input')
      .parent()
      .find('[role="alert"]')
      .should('be.visible')
      .and('contain', 'Must contain a valid routing number');

    // ---- Account Number validation (9‑12 digits) ----
    cy.getBySel('bankaccount-accountNumber-input')
      .type('123')
      .blur();

    cy.getBySel('bankaccount-accountNumber-input')
      .parent()
      .find('[role="alert"]')
      .should('be.visible')
      .and('contain', 'Must contain at least 9 digits');

    // The submit button must remain disabled
    cy.getBySel('bankaccount-submit').should('be.disabled');
  });

  it('soft‑deletes a bank account and marks it as deleted in the UI', () => {
    // Ensure there is at least one account to delete
    cy.getBySelLike('bankaccount-list-item-')
      .first()
      .as('accountToDelete');

    // Intercept the DELETE request
    cy.server();
    cy.route('DELETE', '/bankAccounts/*').as('deleteBankAccount');

    // Click the delete button
    cy.get('@accountToDelete')
      .find('[data-test=bankaccount-delete]')
      .click();

    // Wait for the API call
    cy.wait('@deleteBankAccount')
      .its('status')
      .should('eq', 200);

    // The list item should now display "(Deleted)" and hide the delete button
    cy.get('@accountToDelete')
      .should('contain', '(Deleted)')
      .within(() => {
        cy.get('[data-test=bankaccount-delete]').should('not.exist');
      });
  });

  it('displays the empty state when the user has no bank accounts', () => {
    // Delete all existing accounts via the UI
    cy.getBySelLike('bankaccount-list-item-')
      .each(($el) => {
        cy.wrap($el).find('[data-test=bankaccount-delete]').click();
        // Wait for each delete request to settle before proceeding
        cy.wait('@deleteBankAccount');
      });

    // After all deletions the empty list component should be visible
    cy.get('[data-test=empty-list-header]')
      .should('be.visible')
      .and('contain', 'No Bank Accounts');

    // The empty list component also renders a placeholder container
    cy.get('[data-test=empty-list-children]').should('be.visible');
  });
});
