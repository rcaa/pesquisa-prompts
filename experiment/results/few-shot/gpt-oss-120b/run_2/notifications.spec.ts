/// <reference types="cypress" />

/**
 * Cypress Real World App – Notifications feature tests
 *
 * Covers:
 *  1. Unread notifications badge count updates after a payment is received.
 *  2. Notifications list displays the correct unread items.
 *  3. Dismissing a notification marks it as read and updates the badge count.
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *   - cy.login()
 *   - cy.switchUser()
 *   - cy.createTransaction()
 *   - cy.getBySel()
 *   - cy.getBySelLike()
 *   - cy.database()
 *
 * The test suite seeds the database before each run and fetches two distinct
 * users from the seeded data to act as the sender and the receiver.
 */

describe('Notifications – end‑to‑end flow', () => {
  // Hold the two users we will use throughout the suite
  let userA: { id: string; username: string; fullName: string };
  let userB: { id: string; username: string; fullName: string };

  /**
   * Seed the DB and fetch two users (userA → sender, userB → receiver).
   * The seeded data always contains at least two users.
   */
  before(() => {
    // Reset & seed the test database
    cy.task('db:seed');

    // Grab the first two users from the database
    cy.task('find:database', {
      entity: 'users',
      query: { username: 'user1' },
    }).then((u: any) => {
      userA = { id: u.id, username: u.username, fullName: u.fullName };
    });

    cy.task('find:database', {
      entity: 'users',
      query: { username: 'user2' },
    }).then((u: any) => {
      userB = { id: u.id, username: u.username, fullName: u.fullName };
    });
  });

  /**
   * Ensure we start each test with a clean UI state:
   * - Log in as userA (the sender)
   * - Verify the notifications badge is empty
   */
  beforeEach(() => {
    // Log in as the sender
    cy.login(userA.username, Cypress.env('defaultPassword'));

    // The badge should not be visible (no unread notifications yet)
    cy.getBySel('nav-top-notifications-count')
      .should('not.exist');
  });

  it('displays an unread notification badge after the receiver gets a payment', () => {
    // ----------------------------------------------------------------------
    // 1️⃣  User A creates a payment transaction for User B
    // ----------------------------------------------------------------------
    const transactionPayload = {
      amount: 5000, // $50.00 (Dinero expects cents)
      description: 'Cypress test payment',
      transactionType: 'PAYMENT', // matches the UI enum
      sender: { id: userA.id, fullName: userA.fullName },
      receiver: { id: userB.id, fullName: userB.fullName },
    };

    cy.createTransaction(transactionPayload);

    // ----------------------------------------------------------------------
    // 2️⃣  Switch to User B – the receiver – and verify badge count
    // ----------------------------------------------------------------------
    cy.switchUser(userB.username).then(() => {
      // The badge should now show exactly one unread notification
      cy.getBySel('nav-top-notifications-count')
        .should('be.visible')
        .and('contain', '1');
    });

    // ----------------------------------------------------------------------
    // 3️⃣  Open the notifications page and assert the content
    // ----------------------------------------------------------------------
    cy.getBySel('nav-top-notifications-link').click();

    // Verify we are on the notifications route
    cy.location('pathname').should('eq', '/notifications');

    // The list should contain a single item
    cy.getBySelLike('notification-list-item-')
      .should('have.length', 1)
      .first()
      .as('firstNotification');

    // The text should mention the sender and the payment action
    cy.get('@firstNotification')
      .should('contain', `${userA.fullName} received payment`);

    // ----------------------------------------------------------------------
    // 4️⃣  Dismiss (mark as read) the notification
    // ----------------------------------------------------------------------
    cy.get('@firstNotification')
      .find('[data-test^=notification-mark-read-]')
      .click();

    // After dismissal the badge count should disappear
    cy.getBySel('nav-top-notifications-count')
      .should('not.exist');

    // The notification list should now be empty and show the empty state
    cy.getBySel('notifications-list')
      .should('not.exist');
    cy.getBySel('empty-list')
      .should('be.visible')
      .and('contain', 'Notifications');
  });

  it('handles multiple unread notifications and updates badge correctly', () => {
    // ----------------------------------------------------------------------
    // 1️⃣  Create two separate payments from User A to User B
    // ----------------------------------------------------------------------
    const makePayment = (desc: string) => {
      const payload = {
        amount: 2500,
        description: desc,
        transactionType: 'PAYMENT',
        sender: { id: userA.id, fullName: userA.fullName },
        receiver: { id: userB.id, fullName: userB.fullName },
      };
      cy.createTransaction(payload);
    };

    makePayment('First payment');
    makePayment('Second payment');

    // ----------------------------------------------------------------------
    // 2️⃣  Switch to User B and verify badge shows “2”
    // ----------------------------------------------------------------------
    cy.switchUser(userB.username).then(() => {
      cy.getBySel('nav-top-notifications-count')
        .should('be.visible')
        .and('contain', '2');
    });

    // ----------------------------------------------------------------------
    // 3️⃣  Open notifications page – should list two items
    // ----------------------------------------------------------------------
    cy.getBySel('nav-top-notifications-link').click();

    cy.getBySelLike('notification-list-item-')
      .should('have.length', 2);

    // ----------------------------------------------------------------------
    // 4️⃣  Dismiss one notification – badge should decrement to “1”
    // ----------------------------------------------------------------------
    cy.getBySelLike('notification-list-item-')
      .first()
      .find('[data-test^=notification-mark-read-]')
      .click();

    cy.getBySel('nav-top-notifications-count')
      .should('be.visible')
      .and('contain', '1');

    // ----------------------------------------------------------------------
    // 5️⃣  Dismiss the remaining notification – badge disappears
    // ----------------------------------------------------------------------
    cy.getBySelLike('notification-list-item-')
      .first()
      .find('[data-test^=notification-mark-read-]')
      .click();

    cy.getBySel('nav-top-notifications-count')
      .should('not.exist');

    // Verify empty state again
    cy.getBySel('empty-list')
      .should('be.visible')
      .and('contain', 'Notifications');
  });
});
