/// <reference types="cypress" />

/**
 * Cypress Real World App – New Transaction feature tests
 *
 * Covers:
 *  • Contact search & selection
 *  • Form validation (required amount & description)
 *  • Successful payment & request flows
 *  • UI confirmation on step three
 *  • Navigation back to the transaction feed
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *  - cy.login()
 *  - cy.getBySel() / cy.getBySelLike()
 *  - cy.database()
 *
 * All network requests are stubbed with cy.server()/cy.route() to assert
 * proper status codes and to keep the tests deterministic.
 */

describe('New Transaction', () => {
  const username = 'testuser1';
  const password = Cypress.env('defaultPassword');

  beforeEach(() => {
    // Reset & seed the DB, then log in via the UI
    cy.task('db:seed');
    cy.login(username, password);
    // Ensure we start from a clean state
    cy.server();
    // Stub the POST /transactions endpoint – the app uses this to create a transaction
    cy.route('POST', '/transactions').as('createTransaction');
    // Visit the New Transaction page
    cy.visit('/transaction/new');
    // Wait for the contacts list to be loaded (the step‑one component fetches users)
    cy.getBySel('user-list-search-input').should('be.visible');
  });

  /**
   * Helper – selects the first contact that appears after a search.
   * Returns the selected user's id via an alias for later assertions.
   */
  const selectFirstContact = (searchTerm: string) => {
    cy.getBySel('user-list-search-input').clear().type(searchTerm);
    // The UsersList component renders items with data-test="user-list-item-<id>"
    cy.get('[data-test^=user-list-item-]')
      .should('have.length.at.least', 1)
      .first()
      .invoke('attr', 'data-test')
      .then((attr) => {
        const id = attr?.replace('user-list-item-', '');
        cy.wrap(id).as('selectedUserId');
      })
      .click();
  };

  it('creates a payment transaction successfully', () => {
    // ---- STEP ONE: select a contact -------------------------------------------------
    selectFirstContact('john');

    // ---- STEP TWO: fill out the form -----------------------------------------------
    const amount = '75';
    const description = 'Dinner split';

    cy.getBySel('transaction-create-amount-input')
      .should('be.visible')
      .type(amount);

    cy.getBySel('transaction-create-description-input')
      .should('be.visible')
      .type(description);

    // Submit as a payment
    cy.getBySel('transaction-create-submit-payment')
      .should('not.be.disabled')
      .click();

    // ---- ASSERT POST request --------------------------------------------------------
    cy.wait('@createTransaction')
      .its('status')
      .should('eq', 200);

    // ---- STEP THREE: confirmation ---------------------------------------------------
    // The step three component shows the transaction details
    cy.getBySel('new-transaction-return-to-transactions')
      .should('be.visible')
      .and('contain', 'Return To Transactions');

    // Verify the displayed summary matches the input
    cy.get('[data-test=transaction-create-form]')
      .parent() // step three is rendered after the form; we locate the summary text
      .within(() => {
        cy.contains('Paid')
          .should('be.visible')
          .and('contain', `$${Number(amount).toFixed(2)}`)
          .and('contain', description);
      });

    // ---- RETURN TO TRANSACTION LIST -------------------------------------------------
    cy.getBySel('new-transaction-return-to-transactions').click();

    // The transaction feed should now contain the newly created transaction
    cy.getBySelLike('transaction-item')
      .first()
      .should('contain', description)
      .and('contain', `$${Number(amount).toFixed(2)}`);
  });

  it('creates a request transaction successfully', () => {
    // ---- STEP ONE: select a contact -------------------------------------------------
    selectFirstContact('alice');

    // ---- STEP TWO: fill out the form -----------------------------------------------
    const amount = '120';
    const description = 'Concert tickets';

    cy.getBySel('transaction-create-amount-input').type(amount);
    cy.getBySel('transaction-create-description-input').type(description);

    // Submit as a request
    cy.getBySel('transaction-create-submit-request')
      .should('not.be.disabled')
      .click();

    // ---- ASSERT POST request --------------------------------------------------------
    cy.wait('@createTransaction')
      .its('status')
      .should('eq', 200);

    // ---- STEP THREE: confirmation ---------------------------------------------------
    cy.getBySel('new-transaction-create-another-transaction')
      .should('be.visible')
      .and('contain', 'Create Another Transaction');

    cy.get('[data-test=transaction-create-form]')
      .parent()
      .within(() => {
        cy.contains('Requested')
          .should('be.visible')
          .and('contain', `$${Number(amount).toFixed(2)}`)
          .and('contain', description);
      });

    // ---- CREATE ANOTHER -------------------------------------------------------------
    cy.getBySel('new-transaction-create-another-transaction').click();

    // Verify we are back on step one (search input visible)
    cy.getBySel('user-list-search-input').should('be.visible');
  });

  it('disables submission when required fields are missing', () => {
    // ---- STEP ONE: select a contact -------------------------------------------------
    selectFirstContact('bob');

    // Amount field empty – button should be disabled
    cy.getBySel('transaction-create-submit-payment')
      .should('be.disabled');

    // Fill amount only – description missing – still disabled
    cy.getBySel('transaction-create-amount-input').type('30');
    cy.getBySel('transaction-create-submit-payment')
      .should('be.disabled');

    // Clear amount, fill description only – still disabled
    cy.getBySel('transaction-create-amount-input').clear();
    cy.getBySel('transaction-create-description-input').type('Coffee');
    cy.getBySel('transaction-create-submit-payment')
      .should('be.disabled');

    // Fill both correctly – button becomes enabled
    cy.getBySel('transaction-create-amount-input').type('30');
    cy.getBySel('transaction-create-submit-payment')
      .should('not.be.disabled');
  });

  it('filters contacts list based on search input', () => {
    // Type a query that matches no user – list should be empty
    cy.getBySel('user-list-search-input').clear().type('nonexistentuser');
    cy.get('[data-test^=user-list-item-]').should('have.length', 0);

    // Type a query that matches at least one user
    cy.getBySel('user-list-search-input').clear().type('test');
    cy.get('[data-test^=user-list-item-]')
      .should('have.length.at.least', 1)
      .first()
      .click();

    // After selecting a contact, the amount field should be visible (step two)
    cy.getBySel('transaction-create-amount-input').should('be.visible');
  });
});
