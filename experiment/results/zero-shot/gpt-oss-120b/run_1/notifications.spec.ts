/// <reference types="cypress" />

/**
 * Cypress Real World App – Notifications feature tests
 *
 * Covers:
 *  1. Unread notifications badge count reflects the number of unread items.
 *  2. Payment‑request notification is created when another user initiates a request.
 *  3. Dismissing a notification marks it as read and updates the badge.
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *   - cy.login(username, password)
 *   - cy.switchUser(username)
 *   - cy.createTransaction(payload)
 *   - cy.database(operation, entity, query, logTask?)
 *
 * The test suite seeds the database before the first run to guarantee a clean state.
 */

describe('Notifications', () => {
  const userA = 'user1'; // sender / request initiator
  const userB = 'user2'; // receiver / notification target
  const defaultPassword = Cypress.env('defaultPassword');

  /**
   * Helper – fetch a user record from the in‑memory test DB.
   */
  const getUser = (username: string) => {
    return cy
      .database('find:database', 'users', { username })
      .then((user) => {
        // The task returns the raw DB row; ensure we have the fields we need.
        expect(user).to.have.property('id');
        expect(user).to.have.property('fullName');
        return user as {
          id: string;
          fullName: string;
          username: string;
        };
      });
  };

  /**
   * Seed the DB once for the whole spec.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Ensure we start each test logged out.
   */
  beforeEach(() => {
    // Cypress automatically clears cookies/localStorage between tests,
    // but we explicitly visit the sign‑in page to guarantee a clean UI.
    cy.visit('/signin');
  });

  it('shows correct badge count for unread notifications', () => {
    // --------------------------------------------------------------------
    // 1️⃣  Get the two users from the seeded DB.
    // --------------------------------------------------------------------
    let sender: any;
    let receiver: any;

    getUser(userA).then((u) => {
      sender = u;
    });
    getUser(userB).then((u) => {
      receiver = u;
    });

    // --------------------------------------------------------------------
    // 2️⃣  Log in as the receiver (userB) and verify the badge starts at 0.
    // --------------------------------------------------------------------
    cy.login(userB, defaultPassword);
    cy.getBySel('nav-top-notifications-count')
      .should('have.text', '0')
      .and('be.visible');

    // --------------------------------------------------------------------
    // 3️⃣  Switch to the sender (userA) and create a payment request
    //     transaction where userB is the receiver.
    // --------------------------------------------------------------------
    cy.switchUser(userA);
    cy.createTransaction({
      transactionType: 'REQUEST', // request payment
      amount: 5000, // $50.00 (Dinero expects cents)
      description: 'Test payment request',
      sender,
      receiver,
    });

    // --------------------------------------------------------------------
    // 4️⃣  Switch back to the receiver (userB) and verify badge increments.
    // --------------------------------------------------------------------
    cy.switchUser(userB);
    cy.getBySel('nav-top-notifications-count')
      .should('have.text', '1')
      .and('be.visible');

    // --------------------------------------------------------------------
    // 5️⃣  Open the notifications page and assert the notification content.
    // --------------------------------------------------------------------
    cy.getBySel('nav-top-notifications-link').click();
    cy.url().should('include', '/notifications');

    // The list should be rendered and contain exactly one item.
    cy.getBySel('notifications-list')
      .should('exist')
      .within(() => {
        cy.get('[data-test^=notification-list-item-]')
          .should('have.length', 1)
          .first()
          .as('firstNotification');
      });

    // Verify the text includes the sender's full name and the expected message.
    cy.get('@firstNotification')
      .should('contain.text', `${sender.fullName} requested payment`);

    // --------------------------------------------------------------------
    // 6️⃣  Dismiss (mark as read) the notification and ensure the badge clears.
    // --------------------------------------------------------------------
    cy.get('@firstNotification')
      .find('[data-test^=notification-mark-read-]')
      .click();

    // The notification list should now be empty and the badge count back to 0.
    cy.getBySel('notifications-list')
      .should('not.exist');

    cy.getBySel('nav-top-notifications-count')
      .should('have.text', '0');
  });

  it('creates a like notification and can dismiss it', () => {
    // --------------------------------------------------------------------
    // 1️⃣  Retrieve users.
    // --------------------------------------------------------------------
    let sender: any;
    let receiver: any;

    getUser(userA).then((u) => {
      sender = u;
    });
    getUser(userB).then((u) => {
      receiver = u;
    });

    // --------------------------------------------------------------------
    // 2️⃣  Ensure receiver starts with zero notifications.
    // --------------------------------------------------------------------
    cy.login(userB, defaultPassword);
    cy.getBySel('nav-top-notifications-count')
      .should('have.text', '0');

    // --------------------------------------------------------------------
    // 3️⃣  Sender creates a simple payment (not a request) that will be
    //     visible to the receiver, then likes that transaction.
    // --------------------------------------------------------------------
    cy.switchUser(userA);
    cy.createTransaction({
      transactionType: 'PAYMENT', // normal payment
      amount: 2500,
      description: 'Like test payment',
      sender,
      receiver,
    });

    // Grab the most recent transaction ID from the UI list.
    // The transaction list items have a data-test attribute that starts
    // with "transaction-item-". We pick the first one (most recent).
    cy.getBySelLike('transaction-item-')
      .first()
      .invoke('attr', 'data-test')
      .then((attr) => {
        const transactionId = attr?.replace('transaction-item-', '');
        expect(transactionId, 'transactionId extracted').to.be.a('string');

        // Like the transaction via the API (authenticated via cookies).
        // The UI uses the same endpoint, so a direct request works.
        cy.request({
          method: 'POST',
          url: `${Cypress.env('apiUrl')}/likes`,
          body: { transactionId },
          // Preserve the session cookie set by cy.switchUser (XState login).
          // Cypress automatically includes cookies for the same domain.
        }).its('status').should('eq', 200);
      });

    // --------------------------------------------------------------------
    // 4️⃣  Switch to the receiver and verify a like notification appears.
    // --------------------------------------------------------------------
    cy.switchUser(userB);
    cy.getBySel('nav-top-notifications-count')
      .should('have.text', '1');

    cy.getBySel('nav-top-notifications-link').click();
    cy.getBySel('notifications-list')
      .within(() => {
        cy.get('[data-test^=notification-list-item-]')
          .should('have.length', 1)
          .first()
          .as('likeNotification');
      });

    cy.get('@likeNotification')
      .should('contain.text', `${sender.fullName} liked a transaction`);

    // --------------------------------------------------------------------
    // 5️⃣  Dismiss the like notification.
    // --------------------------------------------------------------------
    cy.get('@likeNotification')
      .find('[data-test^=notification-mark-read-]')
      .click();

    cy.getBySel('notifications-list')
      .should('not.exist');

    cy.getBySel('nav-top-notifications-count')
      .should('have.text', '0');
  });
});
