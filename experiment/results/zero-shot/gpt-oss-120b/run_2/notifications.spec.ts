/// <reference types="cypress" />

/**
 * Cypress Real World App – Notifications feature tests
 *
 * This suite validates:
 *  1. Unread notifications are reflected in the top‑right badge.
 *  2. The notifications page lists unread notifications.
 *  3. User actions that generate notifications (like, comment, payment request/receive)
 *     are correctly displayed.
 *  4. Dismissing (mark‑as‑read) a notification removes it from the list and updates the badge.
 *
 * The tests rely only on the helpers defined in `cypress/support/commands.ts`
 * and the database seeding task defined in `cypress/plugins/index.ts`.
 */

describe('Notifications', () => {
  const userA = { username: 'testuser1', password: Cypress.env('defaultPassword') };
  const userB = { username: 'testuser2', password: Cypress.env('defaultPassword') };

  /**
   * Seed the database once before the whole suite runs.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Before each test we log in as **userA** (the user that will receive notifications)
   * and ensure we start from the home page.
   */
  beforeEach(() => {
    cy.login(userA.username, userA.password);
    cy.visit('/');
    // make sure the sidenav is closed so the badge is visible
    cy.get('body').then(($body) => {
      if ($body.find('[data-test="sidenav-toggle"]').length) {
        cy.getBySel('sidenav-toggle').click({ force: true });
      }
    });
  });

  /**
   * Helper – create a notification for the currently logged‑in user via the API.
   *
   * The backend expects an array of items with at least a `type` and a `userFullName`.
   * The exact shape is not critical for UI verification – we only need a readable
   * `userFullName` to assert the rendered text.
   */
  const createNotification = (type: string, userFullName: string) => {
    return cy.request({
      method: 'POST',
      url: `${Cypress.env('apiUrl')}/notifications/bulk`,
      body: {
        items: [
          {
            type,
            userFullName,
            // a dummy transactionId is sufficient for the UI components
            transactionId: 'dummy-tx-id',
          },
        ],
      },
    });
  };

  /**
   * 1️⃣ Badge count reflects unread notifications.
   */
  it('shows the correct badge count for unread notifications', () => {
    // start with a clean slate – ensure no notifications exist
    cy.reload();
    cy.getBySel('nav-top-notifications-count').should('not.exist');

    // create a single notification
    createNotification('LIKE', 'John Doe').then(() => {
      // the NavBar fetches notifications on mount; reload to trigger the fetch
      cy.reload();

      // badge should now display "1"
      cy.getBySel('nav-top-notifications-count')
        .should('be.visible')
        .and('contain', '1');
    });
  });

  /**
   * 2️⃣ Visiting the notifications page lists unread notifications.
   */
  it('displays unread notifications on the notifications page', () => {
    // create two notifications of different types
    createNotification('LIKE', 'Alice Smith');
    createNotification('COMMENT', 'Bob Johnson');

    // reload to let the NavBar fetch the new notifications
    cy.reload();

    // open the notifications page via the top‑right link
    cy.getBySel('nav-top-notifications-link').click();

    // the page title is rendered by NotificationsContainer – verify it exists
    cy.contains('h2', 'Notifications').should('be.visible');

    // the list should contain exactly two items
    cy.getBySel('notifications-list')
      .should('exist')
      .within(() => {
        cy.get('[data-test^="notification-list-item-"]')
          .should('have.length', 2)
          .first()
          .should('contain.text', 'Alice Smith liked a transaction.');
        cy.get('[data-test^="notification-list-item-"]')
          .eq(1)
          .should('contain.text', 'Bob Johnson commented on a transaction.');
      });

    // badge count should still be 2 (unread)
    cy.getBySel('nav-top-notifications-count')
      .should('contain', '2');
  });

  /**
   * 3️⃣ Trigger notifications via UI actions (like, comment, payment request/receive)
   *     and verify they appear.
   *
   * The test logs in as **userB**, performs actions that affect **userA**,
   * then switches back to **userA** to validate the generated notifications.
   */
  it('creates notifications from user actions (like, comment, payment)', () => {
    // ---- STEP 1: userB performs actions that generate notifications for userA ----
    cy.logoutByXstate(); // log out userA
    cy.loginByXstate(userB.username, userB.password); // log in as userB

    // Helper to locate a transaction belonging to userA.
    // For simplicity we pick the first transaction item in the list.
    cy.getBySelLike('transaction-item')
      .first()
      .as('targetTx');

    // 1️⃣ Like the transaction
    cy.get('@targetTx')
      .find('[data-test="transaction-like-button"]')
      .click({ force: true });

    // 2️⃣ Comment on the transaction
    const commentText = 'Cypress test comment';
    cy.get('@targetTx')
      .find('[data-test="transaction-comment-button"]')
      .click({ force: true });
    cy.get('[data-test="comment-input"]').type(commentText);
    cy.get('[data-test="comment-submit"]').click();

    // 3️⃣ Request a payment from userA
    cy.get('@targetTx')
      .find('[data-test="transaction-request-payment-button"]')
      .click({ force: true });
    cy.get('[data-test="payment-request-amount"]').type('15');
    cy.get('[data-test="payment-request-submit"]').click();

    // 4️⃣ Simulate userA receiving a payment (we use the API for speed)
    //   – first we need userA's id; fetch it from the seeded DB.
    cy.task('find:database', {
      entity: 'users',
      query: { username: userA.username },
    }).then((foundUser: any) => {
      const userAId = foundUser.id;
      // create a "PAYMENT_RECEIVED" notification for userA
      return cy.request({
        method: 'POST',
        url: `${Cypress.env('apiUrl')}/notifications/bulk`,
        body: {
          items: [
            {
              type: 'PAYMENT_RECEIVED',
              userFullName: 'Charlie Payment',
              transactionId: 'dummy-tx-id',
            },
          ],
        },
        // ensure the request is made as userA (so the notification is attached to them)
        auth: {
          bearer: Cypress.env('authToken'), // set by cy.loginByXstate internally
        },
      });
    });

    // ---- STEP 2: Switch back to userA and verify notifications ----
    cy.switchUser(userA.username);

    // open notifications page
    cy.getBySel('nav-top-notifications-link').click();

    // Expect four notifications (like, comment, payment request, payment received)
    cy.get('[data-test^="notification-list-item-"]')
      .should('have.length', 4)
      .then(($items) => {
        const texts = $items.map((i, el) => Cypress.$(el).text()).get();
        expect(texts).to.include.members([
          `${userB.username} liked a transaction.`,
          `${userB.username} commented on a transaction.`,
          `${userB.username} requested payment.`,
          `Charlie Payment received payment.`,
        ]);
      });
  });

  /**
   * 4️⃣ Dismissing (mark‑as‑read) a notification updates UI and badge.
   */
  it('allows the user to dismiss a notification and updates the badge count', () => {
    // Ensure there is at least one notification
    createNotification('LIKE', 'Diana Prince');

    cy.reload();

    // Verify badge shows 1
    cy.getBySel('nav-top-notifications-count')
      .should('contain', '1');

    // Open notifications page
    cy.getBySel('nav-top-notifications-link').click();

    // Find the notification item
    cy.get('[data-test^="notification-list-item-"]')
      .first()
      .as('firstNotification');

    // Click the dismiss button (different UI for xs breakpoint)
    cy.get('@firstNotification')
      .within(() => {
        cy.get('[data-test^="notification-mark-read-"]').click();
      });

    // The item should be removed from the list
    cy.get('[data-test^="notification-list-item-"]').should('have.length', 0);

    // Badge count should disappear (no unread notifications)
    cy.getBySel('nav-top-notifications-count').should('not.exist');
  });
});
