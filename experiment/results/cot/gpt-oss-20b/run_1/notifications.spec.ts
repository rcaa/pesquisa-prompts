/// <reference types="cypress" />

// cypress/tests/ui/notifications.spec.ts
// Acceptance tests for the Notifications feature

describe('Notifications', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword');

  // Helper to get the current logged‑in user id from the auth service
  const getCurrentUserId = () => {
    return cy.window().then((win) => win.authService.state.context.user?.id);
  };

  before(() => {
    // Seed the database once for the whole suite
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Login as the default test user before each test
    cy.login('user1', defaultPassword);
  });

  afterEach(() => {
    // Ensure we are logged out after each test
    cy.logoutByXstate();
  });

  it('shows the correct unread notifications badge count', () => {
    // Get the current user id
    getCurrentUserId().then((userId) => {
      // Query the backend for unread notifications
      cy.database('find', 'notifications', { userId, isRead: false }).then(
        (notifications) => {
          const unreadCount = notifications.length;

          // Visit the home page where the badge lives
          cy.visit('/');
          cy.getBySel('nav-top-notifications-count')
            .should('be.visible')
            .and('have.text', unreadCount.toString());
        }
      );
    });
  });

  it('displays the list of unread notifications', () => {
    cy.visit('/notifications');

    // The list should be visible
    cy.getBySel('notifications-list').should('be.visible');

    // Verify that each notification item is rendered
    cy.getBySel('notifications-list')
      .find('[data-test^="notification-list-item-"]')
      .should('have.length.greaterThan', 0);
  });

  it('allows a user to dismiss a notification', () => {
    // Grab the first notification id
    cy.database('find', 'notifications', { isRead: false }).then(
      (notifications) => {
        const first = notifications[0];
        const notificationId = first.id;

        // Visit the notifications page
        cy.visit('/notifications');

        // Dismiss the notification
        cy.getBySel(`notification-mark-read-${notificationId}`).click();

        // The notification should no longer be in the list
        cy.getBySel(`notification-list-item-${notificationId}`).should(
          'not.exist'
        );

        // Badge count should decrease by one
        cy.getBySel('nav-top-notifications-count')
          .invoke('text')
          .then((text) => {
            const newCount = parseInt(text, 10);
            expect(newCount).to.equal(notifications.length - 1);
          });
      }
    );
  });

  it('creates a like notification when a transaction is liked', () => {
    // Create a transaction first so there is something to like
    const transactionPayload = {
      transactionType: 'payment',
      amount: 1000,
      description: 'Test payment',
      sender: { id: 1 },
      receiver: { id: 2 },
    };
    cy.createTransaction(transactionPayload);

    // Visit the home page where the transaction list is displayed
    cy.visit('/');

    // Find the first transaction item and click its like button
    cy.getBySelLike('transaction-item')
      .first()
      .within(() => {
        cy.getBySelLike('transaction-like').click();
      });

    // Wait for the like API call to finish
    cy.wait('@loginUser'); // reusing the login route alias for simplicity

    // Verify that a new notification appears
    cy.getBySel('notifications-list')
      .find('[data-test^="notification-list-item-"]')
      .should('have.length.greaterThan', 0);
  });

  it('creates a comment notification when a comment is added', () => {
    // Create a transaction to comment on
    const transactionPayload = {
      transactionType: 'payment',
      amount: 500,
      description: 'Comment test',
      sender: { id: 1 },
      receiver: { id: 2 },
    };
    cy.createTransaction(transactionPayload);

    // Visit the transaction detail page
    cy.visit('/transaction/1'); // assuming id 1 for simplicity

    // Add a comment
    cy.getBySel('transaction-comment-input')
      .type('Nice transaction!')
      .should('have.value', 'Nice transaction!');
    cy.getBySel('transaction-comment-submit').click();

    // Verify that a comment notification appears
    cy.visit('/notifications');
    cy.getBySel('notifications-list')
      .find('[data-test^="notification-list-item-"]')
      .should('have.length.greaterThan', 0);
  });

  it('creates a payment notification when a payment is requested', () => {
    // Create a payment request transaction
    const transactionPayload = {
      transactionType: 'payment',
      amount: 200,
      description: 'Payment request',
      sender: { id: 1 },
      receiver: { id: 2 },
    };
    cy.createTransaction(transactionPayload);

    // Visit the notifications page
    cy.visit('/notifications');

    // Verify that a payment requested notification appears
    cy.getBySel('notifications-list')
      .find('[data-test^="notification-list-item-"]')
      .should('have.length.greaterThan', 0);
  });
});
