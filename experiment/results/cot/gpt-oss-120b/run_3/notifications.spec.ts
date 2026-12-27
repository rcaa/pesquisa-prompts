/// <reference types="cypress" />

/**
 * Cypress Real World App – Notifications feature tests
 *
 * This suite validates:
 *   1. Unread‑notification badge count on the top navigation bar.
 *   2. The appearance of a notification after another user creates a
 *      payment‑request transaction.
 *   3. Dismissing (mark‑as‑read) a notification updates the UI and badge.
 *
 * The tests rely only on the helpers that are already part of the project:
 *   - cy.loginByApi(username, password)
 *   - cy.createTransaction(payload)
 *   - cy.switchUser(username) – uses XState login/logout flow
 *   - cy.database(operation, entity, query, logTask)
 *   - cy.task('db:seed')
 *   - cy.getBySel / cy.getBySelLike (data‑test selectors)
 */

describe('Notifications', () => {
  // Users that are seeded by the backend test‑data route.
  // The exact usernames are not hard‑coded – we fetch the first two users
  // from the in‑memory DB so the test stays resilient to seed changes.
  let userA: any; // sender – will create a payment request
  let userB: any; // receiver – will receive the notification

  /**
   * Seed the DB and cache two distinct users before every test.
   */
  beforeEach(() => {
    // Reset DB to a known state.
    cy.task('db:seed');

    // Grab the first two users from the seeded data.
    // The `find:database` task returns a single matching record.
    cy.database('find:database', 'users', { username: 'testuser1' }).then((u) => {
      userA = u;
    });
    cy.database('find:database', 'users', { username: 'testuser2' }).then((u) => {
      userB = u;
    });
  });

  /**
   * Helper – log in as a given user via the API (fast, no UI).
   */
  const loginAs = (user: any) => {
    cy.loginByApi(user.username, Cypress.env('defaultPassword'));
  };

  /**
   * Scenario:
   *   - User A sends a payment request to User B.
   *   - User B sees an unread notification badge = 1.
   *   - The notification list displays the correct message.
   *   - Dismissing the notification clears the badge.
   */
  it('shows a notification badge when a payment request is received and allows dismissing it', () => {
    // -----------------------------------------------------------------------
    // 1️⃣  Log in as the sender (User A) and create a payment‑request transaction.
    // -----------------------------------------------------------------------
    cy.wrap(null).then(() => {
      // Ensure both users have been loaded from the DB.
      expect(userA, 'userA is defined').to.have.property('id');
      expect(userB, 'userB is defined').to.have.property('id');
    });

    loginAs(userA);

    // Payload for a payment request. The exact `transactionType` string is
    // derived from the app’s UI – “REQUEST” is the value used for a request.
    const transactionPayload = {
      transactionType: 'REQUEST', // could be 'PAYMENT' or 'REQUEST' in the app
      amount: 5000, // $50.00 (Dinero.js stores cents)
      description: 'Test payment request',
      sender: { id: userA.id },
      receiver: { id: userB.id },
    };

    // Use the custom command that talks directly to the XState service.
    cy.createTransaction(transactionPayload);

    // -----------------------------------------------------------------------
    // 2️⃣  Switch to the receiver (User B) – this logs out User A and logs in B.
    // -----------------------------------------------------------------------
    cy.switchUser(userB.username);

    // -----------------------------------------------------------------------
    // 3️⃣  Verify the top‑right notification badge shows “1”.
    // -----------------------------------------------------------------------
    // The badge is rendered only when there is at least one unread notification.
    cy.getBySel('nav-top-notifications-count')
      .should('be.visible')
      .and('have.text', '1');

    // -----------------------------------------------------------------------
    // 4️⃣  Open the notifications page and assert the notification content.
    // -----------------------------------------------------------------------
    cy.getBySel('nav-top-notifications-link').click();

    // Wait for the notifications fetch request to settle (backend route: GET /notifications)
    cy.server();
    cy.route('GET', '/notifications*').as('fetchNotifications');
    cy.wait('@fetchNotifications');

    // The list should contain exactly one item.
    cy.get('[data-test^=notification-list-item-]')
      .should('have.length', 1)
      .as('notificationItem');

    // Extract the notification id from the data‑test attribute for later use.
    cy.get('@notificationItem')
      .invoke('attr', 'data-test')
      .then((attr) => {
        const match = attr?.match(/notification-list-item-(.+)/);
        expect(match).to.have.length(2);
        const notificationId = match![1];

        // Verify the textual description contains the sender’s full name and the
        // expected “requested payment” wording.
        cy.get('@notificationItem')
          .find('li')
          .should('contain.text', `${userA.fullName} requested payment`);

        // -------------------------------------------------------------------
        // 5️⃣  Dismiss (mark as read) the notification.
        // -------------------------------------------------------------------
        cy.getBySel(`notification-mark-read-${notificationId}`).click();

        // After dismissal the badge should disappear (no unread notifications).
        cy.getBySel('nav-top-notifications-count').should('not.exist');

        // The notification list should now be empty and show the EmptyList UI.
        cy.get('[data-test=notifications-list]').should('not.exist');
        cy.getBySel('empty-list')
          .should('be.visible')
          .and('contain.text', 'No Notifications');
      });
  });

  /**
   * Additional sanity check – ensure that a comment on a transaction creates
   * a comment‑type notification for the transaction owner.
   *
   * This test re‑uses the same users but follows a different interaction path.
   */
  it('creates a comment notification when another user comments on a transaction', () => {
    // Log in as User A and create a *payment* transaction (not a request) so that
    // User B becomes the owner of the transaction.
    cy.wrap(null).then(() => {
      expect(userA).to.have.property('id');
      expect(userB).to.have.property('id');
    });

    loginAs(userA);

    const paymentPayload = {
      transactionType: 'PAYMENT',
      amount: 2500,
      description: 'Payment for test',
      sender: { id: userA.id },
      receiver: { id: userB.id },
    };

    cy.createTransaction(paymentPayload).then(() => {
      // The created transaction is stored in the XState context; we can fetch it
      // via the UI to obtain its id for commenting.
      cy.visit('/transactions');
      cy.getBySelLike('transaction-item')
        .first()
        .as('createdTransaction')
        .find('[data-test=transaction-item-id]')
        .invoke('text')
        .as('transactionId');
    });

    // Switch to User B (the receiver) who will comment on the transaction.
    cy.switchUser(userB.username);

    // Open the transaction detail page.
    cy.get('@transactionId').then((txId) => {
      cy.visit(`/transaction/${txId}`);
    });

    // Add a comment using the UI.
    cy.getBySel('comment-input').type('Nice transaction!{enter}');

    // Verify that a comment notification appears for User A.
    cy.switchUser(userA.username);
    cy.getBySel('nav-top-notifications-count')
      .should('be.visible')
      .and('have.text', '1');

    cy.getBySel('nav-top-notifications-link').click();
    cy.get('[data-test^=notification-list-item-]')
      .should('have.length', 1)
      .and('contain.text', `${userB.fullName} commented on a transaction`);
  });
});
