/// <reference types="cypress" />

// cypress/tests/ui/transaction-view.spec.ts
// Cypress Real World App – Transaction View acceptance tests
// Requires Cypress 5.4.0 and the custom commands defined in cypress/support/commands.ts

describe('Transaction View', () => {
  const userA = { username: 'alice', password: Cypress.env('defaultPassword') };
  const userB = { username: 'bob', password: Cypress.env('defaultPassword') };

  // Helper to create a transaction via the UI service
  const createTransaction = (payload: any) => {
    cy.createTransaction(payload);
  };

  beforeEach(() => {
    // Seed the database before each test
    cy.task('db:seed');
    // Login as user A
    cy.login(userA.username, userA.password);
  });

  it('should display transaction details correctly', () => {
    // Create a normal transfer transaction
    const payload = {
      transactionType: 'transfer',
      amount: 5000, // in cents
      description: 'Payment for lunch',
      sender: { id: userA.username }, // using username as id for simplicity
      receiver: { id: userB.username },
    };
    createTransaction(payload);

    // The createTransaction command triggers the XState service which
    // will navigate to the transaction detail page automatically.
    // Wait for the transaction list to finish loading
    cy.getBySel('list-skeleton').should('not.be.visible');

    // Grab the first transaction id from the list
    cy.getBySelLike('transaction-item')
      .first()
      .invoke('attr', 'data-test')
      .then((dataTest) => {
        const id = dataTest?.split('-').pop();
        if (!id) throw new Error('Transaction id not found');

        // Visit the detail page directly
        cy.visit(`/transactions/${id}`);

        // Verify header
        cy.getBySel('transaction-detail-header').should('be.visible');

        // Verify description
        cy.contains('Payment for lunch').should('be.visible');

        // Verify amount (formatted by TransactionAmount component)
        cy.contains('$50.00').should('be.visible');

        // Verify like count starts at 0
        cy.getBySel(`transaction-like-count-${id}`).should('contain', '0');

        // Verify comment section is present but empty
        cy.getBySel(`transaction-comment-input-${id}`).should('be.visible');
        cy.getBySelLike('comment-list-item').should('not.exist');
      });
  });

  it('should allow a user to like a transaction', () => {
    const payload = {
      transactionType: 'transfer',
      amount: 2000,
      description: 'Coffee',
      sender: { id: userA.username },
      receiver: { id: userB.username },
    };
    createTransaction(payload);

    cy.getBySel('list-skeleton').should('not.be.visible');

    cy.getBySelLike('transaction-item')
      .first()
      .invoke('attr', 'data-test')
      .then((dataTest) => {
        const id = dataTest?.split('-').pop();
        if (!id) throw new Error('Transaction id not found');

        cy.visit(`/transactions/${id}`);

        // Like the transaction
        cy.getBySel(`transaction-like-button-${id}`).click();

        // Like count should increment
        cy.getBySel(`transaction-like-count-${id}`).should('contain', '1');

        // Button should be disabled after liking
        cy.getBySel(`transaction-like-button-${id}`).should('be.disabled');
      });
  });

  it('should allow a user to comment on a transaction', () => {
    const payload = {
      transactionType: 'transfer',
      amount: 3000,
      description: 'Book',
      sender: { id: userA.username },
      receiver: { id: userB.username },
    };
    createTransaction(payload);

    cy.getBySel('list-skeleton').should('not.be.visible');

    cy.getBySelLike('transaction-item')
      .first()
      .invoke('attr', 'data-test')
      .then((dataTest) => {
        const id = dataTest?.split('-').pop();
        if (!id) throw new Error('Transaction id not found');

        cy.visit(`/transactions/${id}`);

        // Type a comment
        const commentText = 'Nice transaction!';
        cy.getBySel(`transaction-comment-input-${id}`)
          .type(commentText)
          .should('have.value', commentText);

        // Submit the form
        cy.getBySel(`transaction-comment-input-${id}`).closest('form').submit();

        // Comment should appear in the list
        cy.getBySelLike(`comment-list-item-${id}`).should('contain', commentText);
      });
  });

  it('should allow the receiver to accept or reject a payment request', () => {
    // Create a payment request from user A to user B
    const payload = {
      transactionType: 'request',
      amount: 1500,
      description: 'Rent share',
      sender: { id: userA.username },
      receiver: { id: userB.username },
    };
    createTransaction(payload);

    cy.getBySel('list-skeleton').should('not.be.visible');

    // Switch to user B (the receiver)
    cy.switchUser(userB.username);

    // Grab the transaction id
    cy.getBySelLike('transaction-item')
      .first()
      .invoke('attr', 'data-test')
      .then((dataTest) => {
        const id = dataTest?.split('-').pop();
        if (!id) throw new Error('Transaction id not found');

        cy.visit(`/transactions/${id}`);

        // Accept button should be visible
        cy.getBySel(`transaction-accept-request-${id}`).should('be.visible');
        cy.getBySel(`transaction-reject-request-${id}`).should('be.visible');

        // Accept the request
        cy.getBySel(`transaction-accept-request-${id}`).click();

        // After acceptance, both buttons should disappear
        cy.getBySel(`transaction-accept-request-${id}`).should('not.exist');
        cy.getBySel(`transaction-reject-request-${id}`).should('not.exist');

        // The transaction status should now be 'accepted' – the UI may not display it,
        // but we can verify that the request buttons are gone.
      });
  });

  it('should allow the receiver to reject a payment request', () => {
    // Create a payment request from user A to user B
    const payload = {
      transactionType: 'request',
      amount: 2000,
      description: 'Dinner',
      sender: { id: userA.username },
      receiver: { id: userB.username },
    };
    createTransaction(payload);

    cy.getBySel('list-skeleton').should('not.be.visible');

    // Switch to user B (the receiver)
    cy.switchUser(userB.username);

    // Grab the transaction id
    cy.getBySelLike('transaction-item')
      .first()
      .invoke('attr', 'data-test')
      .then((dataTest) => {
        const id = dataTest?.split('-').pop();
        if (!id) throw new Error('Transaction id not found');

        cy.visit(`/transactions/${id}`);

        // Reject button should be visible
        cy.getBySel(`transaction-reject-request-${id}`).should('be.visible');

        // Reject the request
        cy.getBySel(`transaction-reject-request-${id}`).click();

        // After rejection, both buttons should disappear
        cy.getBySel(`transaction-accept-request-${id}`).should('not.exist');
        cy.getBySel(`transaction-reject-request-${id}`).should('not.exist');
      });
  });
});
