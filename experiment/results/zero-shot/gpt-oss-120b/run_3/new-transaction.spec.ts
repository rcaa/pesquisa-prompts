/// <reference types="cypress" />

/**
 * New Transaction feature tests
 *
 * Covers:
 *  - Searching & selecting a contact
 *  - Creating a payment transaction
 *  - Creating a request transaction
 *  - Form validation (required amount & description)
 *  - Verifying transaction appears in the feed after creation
 */

describe('New Transaction', () => {
  // Users used throughout the suite
  let sender: any;
  let receiver: any;

  /**
   * Seed the database and fetch two distinct users:
   *  - `sender`   – the user we will log in as
   *  - `receiver` – the contact we will transact with
   */
  before(() => {
    // Reset DB to a known state
    cy.task('db:seed');

    // Grab two users from the seeded data
    cy.database('find', 'users', { username: 'testuser' }).then((user) => {
      sender = user;
    });

    cy.database('find', 'users', { username: 'testuser2' }).then((user) => {
      receiver = user;
    });

    // Log in via UI (ensures cookies / session are correctly set)
    cy.login(sender.username, Cypress.env('defaultPassword'));
  });

  // Preserve the authentication cookie between tests
  beforeEach(() => {
    Cypress.Cookies.preserveOnce('connect.sid', 'sessionId', 'jwt');
  });

  /**
   * Helper – navigate to the New Transaction flow and ensure we start on step one.
   */
  const startNewTransaction = () => {
    // The route used by the app for creating a transaction
    cy.visit('/transaction/new');
    // Verify we are on step one (contact selection)
    cy.getBySel('transaction-list-filter-amount-range-button').should('not.exist'); // sanity check
    cy.getBySel('user-list-search-input').should('be.visible');
  };

  /**
   * Helper – select a contact from the list (or via search)
   */
  const selectContact = (contact: any) => {
    // Use the search box to narrow down the list (optional but more deterministic)
    cy.getBySel('user-list-search-input')
      .clear()
      .type(contact.username, { delay: 0 });

    // Click the list item that matches the contact id
    cy.get(`[data-test="user-list-item-${contact.id}"]`).click();

    // After selection, step two (payment form) should be visible
    cy.getBySel('transaction-create-form').should('be.visible');
  };

  /**
   * Helper – fill the transaction form and submit.
   *
   * @param amount      Amount in dollars (e.g., 25)
   * @param description Text description
   * @param type        'payment' | 'request'
   */
  const submitTransaction = (amount: number, description: string, type: 'payment' | 'request') => {
    // Amount field uses a custom NumberFormat component – type the raw number
    cy.getBySel('transaction-create-amount-input')
      .clear()
      .type(`${amount}`);

    // Description field
    cy.getBySel('transaction-create-description-input')
      .clear()
      .type(description);

    // Click the appropriate button
    const buttonTestId =
      type === 'payment'
        ? 'transaction-create-submit-payment'
        : 'transaction-create-submit-request';
    cy.getBySel(buttonTestId).click();

    // Step three (confirmation) should appear
    cy.getBySel('new-transaction-return-to-transactions').should('be.visible');
    cy.getBySel('new-transaction-create-another-transaction').should('be.visible');

    // Verify the details displayed match the submitted data
    const formattedAmount = `$${amount.toFixed(2)}`;
    cy.contains(formattedAmount).should('be.visible');
    cy.contains(description).should('be.visible');
  };

  /**
   * Test: form validation – submit button disabled when required fields are missing.
   */
  it('validates required fields on the transaction form', () => {
    startNewTransaction();
    selectContact(receiver);

    // Both fields empty – both buttons should be disabled
    cy.getBySel('transaction-create-submit-payment').should('be.disabled');
    cy.getBySel('transaction-create-submit-request').should('be.disabled');

    // Fill only amount – still disabled
    cy.getBySel('transaction-create-amount-input').type('10');
    cy.getBySel('transaction-create-submit-payment').should('be.disabled');
    cy.getBySel('transaction-create-submit-request').should('be.disabled');

    // Clear amount, fill only description – still disabled
    cy.getBySel('transaction-create-amount-input').clear();
    cy.getBySel('transaction-create-description-input').type('Just a note');
    cy.getBySel('transaction-create-submit-payment').should('be.disabled');
    cy.getBySel('transaction-create-submit-request').should('be.disabled');

    // Fill both – buttons become enabled
    cy.getBySel('transaction-create-amount-input').type('15');
    cy.getBySel('transaction-create-submit-payment').should('not.be.disabled');
    cy.getBySel('transaction-create-submit-request').should('not.be.disabled');
  });

  /**
   * Test: create a payment transaction and verify it appears in the feed.
   */
  it('creates a payment transaction successfully', () => {
    const amount = 42;
    const description = 'Lunch payment';

    startNewTransaction();
    selectContact(receiver);
    submitTransaction(amount, description, 'payment');

    // Return to the transaction list
    cy.getBySel('new-transaction-return-to-transactions').click();

    // The newly created transaction should be listed (search by description)
    cy.getBySelLike('transaction-item')
      .contains(description)
      .should('be.visible')
      .parent()
      .within(() => {
        // Verify amount is displayed correctly (the UI formats cents to dollars)
        cy.contains(`$${amount.toFixed(2)}`).should('be.visible');
      });

    // Verify via the API that the transaction exists
    cy.task('find:database', {
      entity: 'transactions',
      query: { description },
    }).then((tx) => {
      expect(tx).to.have.property('amount', amount * 100); // stored as cents
      expect(tx).to.have.property('transactionType', 'payment');
      expect(tx.senderId).to.equal(sender.id);
      expect(tx.receiverId).to.equal(receiver.id);
    });
  });

  /**
   * Test: create a request transaction and verify it appears in the feed.
   */
  it('creates a request transaction successfully', () => {
    const amount = 75;
    const description = 'Dinner request';

    startNewTransaction();
    selectContact(receiver);
    submitTransaction(amount, description, 'request');

    // Return to the transaction list
    cy.getBySel('new-transaction-return-to-transactions').click();

    // Verify the request appears in the feed
    cy.getBySelLike('transaction-item')
      .contains(description)
      .should('be.visible')
      .parent()
      .within(() => {
        cy.contains(`$${amount.toFixed(2)}`).should('be.visible');
        cy.contains('Requested').should('be.visible');
      });

    // Verify via the API
    cy.task('find:database', {
      entity: 'transactions',
      query: { description },
    }).then((tx) => {
      expect(tx).to.have.property('amount', amount * 100);
      expect(tx).to.have.property('transactionType', 'request');
      expect(tx.senderId).to.equal(sender.id);
      expect(tx.receiverId).to.equal(receiver.id);
    });
  });

  /**
   * Test: creating another transaction from the confirmation screen works.
   */
  it('allows creating another transaction from the success screen', () => {
    const amount = 20;
    const description = 'Coffee';

    startNewTransaction();
    selectContact(receiver);
    submitTransaction(amount, description, 'payment');

    // Click "Create Another Transaction"
    cy.getBySel('new-transaction-create-another-transaction').click();

    // Should be back on step one with the contact list visible
    cy.getBySel('user-list-search-input').should('be.visible');
    cy.getBySel('transaction-create-form').should('not.exist');
  });
});
