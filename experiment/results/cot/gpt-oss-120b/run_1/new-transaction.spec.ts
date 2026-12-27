/// <reference types="cypress" />

/**
 * New Transaction feature tests for Cypress Real World App
 *
 * Covers:
 *  - Selecting a contact (search & click)
 *  - Form validation (buttons disabled, required fields)
 *  - Submitting a **payment** transaction
 *  - Submitting a **request** transaction
 *  - Verifying that the created transaction appears in the feed
 *
 * The test suite relies on the custom Cypress commands defined in
 * `cypress/support/commands.ts`:
 *   - cy.loginByXstate(username, password?)
 *   - cy.getBySel(selector)
 *   - cy.getBySelLike(selector)
 *   - cy.task('db:seed')
 *
 * All selectors are based on the `data-test` attributes used throughout the
 * application.
 */

describe('New Transaction', () => {
  const USER_A = 'testuser1'; // default seeded user (exists in test data)
  const USER_B = 'testuser2'; // another seeded user to act as a contact
  const PASSWORD = Cypress.env('defaultPassword');

  /**
   * Seed the in‑memory database once before the whole suite runs.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Log in before each test case using the XState‑based login command.
   */
  beforeEach(() => {
    cy.loginByXstate(USER_A, PASSWORD);
  });

  /**
   * Helper – navigate to the “Create Transaction” page and ensure we are on
   * step one (contact selection).
   */
  const goToCreateTransaction = () => {
    cy.visit('/transaction/new');
    // Step one UI: search input should be visible
    cy.getBySel('user-list-search-input').should('be.visible');
  };

  /**
   * Helper – select a contact from the list by searching for the username.
   */
  const selectContact = (username: string) => {
    // type into the search field; the list updates automatically
    cy.getBySel('user-list-search-input').clear().type(username, { delay: 0 });

    // wait for at least one list item to appear and click the first match
    cy.getBySelLike('user-list-item-')
      .should('have.length.at.least', 1)
      .first()
      .click();

    // after selection we should be on step two (payment form)
    cy.getBySel('transaction-create-form').should('be.visible');
  };

  /**
   * Helper – fill the transaction form (amount & description) and submit.
   *
   * @param type "payment" | "request"
   */
  const fillAndSubmitForm = (type: 'payment' | 'request') => {
    // amount input uses a custom NumberFormat component – type the raw number
    cy.getBySel('transaction-create-amount-input')
      .clear()
      .type('50', { delay: 0 });

    cy.getBySel('transaction-create-description-input')
      .clear()
      .type('Lunch with friends', { delay: 0 });

    // click the appropriate submit button
    const buttonTestId =
      type === 'payment'
        ? 'transaction-create-submit-payment'
        : 'transaction-create-submit-request';

    cy.getBySel(buttonTestId).click();

    // Step three – confirmation screen – should appear
    cy.getBySel('new-transaction-return-to-transactions')
      .should('be.visible')
      .and('contain', 'Return To Transactions');
  };

  /**
   * Helper – after returning to the transaction feed, verify that a transaction
   * with the expected amount and description exists.
   */
  const verifyTransactionInFeed = (amount: string, description: string) => {
    // Return to the feed (the button on step three)
    cy.getBySel('new-transaction-return-to-transactions').click();

    // The feed shows a list of transaction items; each has a data-test that
    // contains “transaction-item”. We look for the most recent one.
    cy.getBySelLike('transaction-item')
      .first()
      .should('be.visible')
      .and('contain', amount)
      .and('contain', description);
  };

  it('should prevent submission when required fields are empty', () => {
    goToCreateTransaction();
    selectContact(USER_B);

    // At this point the form is empty – both submit buttons must be disabled
    cy.getBySel('transaction-create-submit-payment')
      .should('be.disabled')
      .and('have.attr', 'data-test', 'transaction-create-submit-payment');

    cy.getBySel('transaction-create-submit-request')
      .should('be.disabled')
      .and('have.attr', 'data-test', 'transaction-create-submit-request');

    // Fill only the amount – the description is still missing → buttons stay disabled
    cy.getBySel('transaction-create-amount-input').type('30');
    cy.getBySel('transaction-create-submit-payment').should('be.disabled');
    cy.getBySel('transaction-create-submit-request').should('be.disabled');

    // Clear amount, fill only description → still disabled
    cy.getBySel('transaction-create-amount-input').clear();
    cy.getBySel('transaction-create-description-input').type('Coffee');
    cy.getBySel('transaction-create-submit-payment').should('be.disabled');
    cy.getBySel('transaction-create-submit-request').should('be.disabled');
  });

  it('should create a payment transaction successfully', () => {
    goToCreateTransaction();
    selectContact(USER_B);
    fillAndSubmitForm('payment');

    // Verify the confirmation screen shows the correct wording
    cy.getBySel('new-transaction-create-another-transaction')
      .should('be.visible')
      .and('contain', 'Create Another Transaction');

    // Verify the transaction appears in the feed with the correct amount/description
    verifyTransactionInFeed('$50.00', 'Lunch with friends');
  });

  it('should create a request transaction successfully', () => {
    goToCreateTransaction();
    selectContact(USER_B);
    fillAndSubmitForm('request');

    // Verify the confirmation screen shows “Requested”
    cy.getBySel('new-transaction-create-another-transaction')
      .should('be.visible')
      .and('contain', 'Create Another Transaction');

    // Verify the transaction appears in the feed with the correct amount/description
    verifyTransactionInFeed('$50.00', 'Lunch with friends');
  });
});
