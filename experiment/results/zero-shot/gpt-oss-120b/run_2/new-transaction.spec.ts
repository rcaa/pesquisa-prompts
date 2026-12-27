/// <reference types="cypress" />

/**
 * New Transaction feature tests
 *
 * Covers:
 *  - Searching & selecting a contact
 *  - Creating a payment transaction
 *  - Creating a request transaction
 *  - Form validation (required fields, button disabled)
 *  - Balance updates after a payment
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`
 * and the database tasks defined in `cypress/plugins/index.ts`.
 */

describe('New Transaction', () => {
  const username = 'testuser1'; // seeded user – adjust if seed data changes
  const password = Cypress.env('defaultPassword');

  // Helper to fetch a user record from the seeded DB
  const getUser = (query: Record<string, unknown>) => {
    return cy
      .task('find:database', { entity: 'users', query })
      .then((user: any) => user);
  };

  // Seed the DB once for the whole suite
  before(() => {
    cy.task('db:seed');
  });

  // Log in before each test and ensure we start from the home page
  beforeEach(() => {
    cy.loginByXstate(username, password);
    cy.visit('/');
    // make sure the sidenav is closed (desktop) or opened (mobile) – the UI works either way
    if (Cypress.config('viewportWidth') < Cypress.env('mobileViewportWidthBreakpoint')) {
      cy.getBySel('sidenav-toggle').click({ force: true });
    }
  });

  /**
   * -------------------------------------------------------------------------
   * 1️⃣  PAYMENT TRANSACTION
   * -------------------------------------------------------------------------
   */
  it('creates a payment transaction and updates balances', () => {
    // -----------------------------------------------------------------------
    // 1️⃣  Capture balances before the transaction
    // -----------------------------------------------------------------------
    let senderBefore: number;
    let receiverBefore: number;
    let receiverId: string;

    // fetch the logged‑in user (sender)
    getUser({ username }).then((sender: any) => {
      senderBefore = Number(sender.balance);
    });

    // fetch any other user to act as the receiver (first user that is not the sender)
    cy.task('filter:database', {
      entity: 'users',
      query: [{ username: { $ne: username } }],
    }).then((users: any[]) => {
      const receiver = users[0];
      receiverId = receiver.id;
      receiverBefore = Number(receiver.balance);
    });

    // -----------------------------------------------------------------------
    // 2️⃣  Navigate to the New Transaction flow
    // -----------------------------------------------------------------------
    cy.visit('/transaction/new');

    // -----------------------------------------------------------------------
    // 3️⃣  STEP ONE – select a contact
    // -----------------------------------------------------------------------
    // (optional) use the search box to filter – here we just click the first item
    cy.get('[data-test^=user-list-item-]')
      .first()
      .click();

    // Verify we are on step two (the form)
    cy.getBySel('transaction-create-form').should('be.visible');

    // -----------------------------------------------------------------------
    // 4️⃣  STEP TWO – fill the form and submit a PAYMENT
    // -----------------------------------------------------------------------
    const amount = '50';
    const description = 'Lunch with friend';

    cy.getBySel('transaction-create-amount-input')
      .clear()
      .type(amount);

    cy.getBySel('transaction-create-description-input')
      .clear()
      .type(description);

    // The Pay button should be enabled now
    cy.getBySel('transaction-create-submit-payment')
      .should('not.be.disabled')
      .click();

    // -----------------------------------------------------------------------
    // 5️⃣  STEP THREE – confirmation screen
    // -----------------------------------------------------------------------
    cy.getBySel('new-transaction-return-to-transactions')
      .should('be.visible')
      .and('contain', 'Return To Transactions');

    // Verify the details shown match what we entered
    cy.get('body')
      .should('contain', `Paid $${Number(amount).toFixed(2)}`)
      .and('contain', description);

    // -----------------------------------------------------------------------
    // 6️⃣  RETURN TO TRANSACTION LIST and verify the new entry appears
    // -----------------------------------------------------------------------
    cy.getBySel('new-transaction-return-to-transactions').click();

    // The transaction list should now contain an item with our description
    cy.get('[data-test^=transaction-item-]')
      .first()
      .should('contain', description)
      .and('contain', `$${Number(amount).toFixed(2)}`);

    // -----------------------------------------------------------------------
    // 7️⃣  Verify balances have been updated (payment)
    // -----------------------------------------------------------------------
    // Sender balance should have decreased, receiver balance increased
    getUser({ username }).then((sender: any) => {
      const expectedSender = senderBefore - Number(amount);
      expect(Number(sender.balance)).to.be.closeTo(expectedSender, 0.01);
    });

    getUser({ id: receiverId }).then((receiver: any) => {
      const expectedReceiver = receiverBefore + Number(amount);
      expect(Number(receiver.balance)).to.be.closeTo(expectedReceiver, 0.01);
    });
  });

  /**
   * -------------------------------------------------------------------------
   * 2️⃣  REQUEST TRANSACTION
   * -------------------------------------------------------------------------
   */
  it('creates a request transaction', () => {
    // Navigate directly to the new‑transaction page
    cy.visit('/transaction/new');

    // STEP ONE – pick a contact (use the search to demonstrate that feature)
    const searchTerm = 'testuser2';
    cy.getBySel('user-list-search-input')
      .clear()
      .type(searchTerm, { delay: 100 });

    // Wait for the filtered list to appear and click the first result
    cy.get('[data-test^=user-list-item-]')
      .first()
      .click();

    // STEP TWO – fill the form
    const amount = '75';
    const description = 'Dinner request';

    cy.getBySel('transaction-create-amount-input')
      .clear()
      .type(amount);

    cy.getBySel('transaction-create-description-input')
      .clear()
      .type(description);

    // Click the Request button
    cy.getBySel('transaction-create-submit-request')
      .should('not.be.disabled')
      .click();

    // STEP THREE – confirmation
    cy.getBySel('new-transaction-return-to-transactions')
      .should('be.visible')
      .and('contain', 'Return To Transactions');

    // Verify the UI reflects a request
    cy.get('body')
      .should('contain', `Requested $${Number(amount).toFixed(2)}`)
      .and('contain', description);

    // Return to the list and ensure the request appears
    cy.getBySel('new-transaction-return-to-transactions').click();

    cy.get('[data-test^=transaction-item-]')
      .first()
      .should('contain', description)
      .and('contain', `$${Number(amount).toFixed(2)}`);
  });

  /**
   * -------------------------------------------------------------------------
   * 3️⃣  FORM VALIDATION
   * -------------------------------------------------------------------------
   */
  it('validates the transaction form – required fields and button state', () => {
    cy.visit('/transaction/new');

    // Select a contact (first one)
    cy.get('[data-test^=user-list-item-]').first().click();

    // At this point the form is visible but empty
    cy.getBySel('transaction-create-submit-payment').should('be.disabled');
    cy.getBySel('transaction-create-submit-request').should('be.disabled');

    // Fill only the amount – button should still be disabled
    cy.getBySel('transaction-create-amount-input').type('20');
    cy.getBySel('transaction-create-submit-payment').should('be.disabled');
    cy.getBySel('transaction-create-submit-request').should('be.disabled');

    // Clear amount, fill only description – still disabled
    cy.getBySel('transaction-create-amount-input').clear();
    cy.getBySel('transaction-create-description-input').type('Just a note');
    cy.getBySel('transaction-create-submit-payment').should('be.disabled');
    cy.getBySel('transaction-create-submit-request').should('be.disabled');

    // Fill both fields – buttons become enabled
    cy.getBySel('transaction-create-amount-input').type('20');
    cy.getBySel('transaction-create-submit-payment')
      .should('not.be.disabled')
      .and('be.visible');
    cy.getBySel('transaction-create-submit-request')
      .should('not.be.disabled')
      .and('be.visible');
  });
});
