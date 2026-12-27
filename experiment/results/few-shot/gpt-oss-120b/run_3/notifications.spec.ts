/// <reference types="cypress" />

/**
 * Cypress Real World App – Notifications feature tests
 *
 * Covers:
 *  1. Badge count reflects unread notifications.
 *  2. Notification list displays newly generated notifications.
 *  3. Dismissing a notification marks it as read and updates the badge.
 *  4. Notifications are created when another user likes a transaction.
 *
 * Uses the project's custom commands and tasks:
 *  - cy.login(username, password)
 *  - cy.logoutByXstate()
 *  - cy.getBySel / cy.getBySelLike
 *  - cy.task('db:seed')
 *  - cy.task('find:database')
 */

describe('Notifications', () => {
  const userA = { username: 'testuser1' };
  const userB = { username: 'testuser2' };
  const password = Cypress.env('defaultPassword');

  /**
   * Helper – returns the current badge count (as a number).
   */
  const getBadgeCount = (): Cypress.Chainable<number> => {
    return cy
      .getBySel('nav-top-notifications-count')
      .invoke('text')
      .then((txt) => Number(txt));
  };

  /**
   * Helper – logs in via UI and ensures the main page is loaded.
   */
  const login = (username: string) => {
    cy.login(username, password);
    // wait for the auth check to finish
    cy.wait('@getUserProfile');
    // ensure the sidenav shows the logged‑in user name
    cy.getBySel('sidenav-username').should('contain', username);
  };

  before(() => {
    // Reset & seed the DB once for the whole suite
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Preserve the session cookie between tests to speed up login
    Cypress.Cookies.preserveOnce('connect.sid');
  });

  it('shows zero badge count when there are no unread notifications', () => {
    cy.server();
    cy.route('GET', '/notifications').as('fetchNotifications');

    login(userA.username);

    // Open notifications page – badge should be 0 or not rendered
    cy.getBySel('nav-top-notifications-link').click();
    cy.wait('@fetchNotifications');

    // If the badge exists it should display 0, otherwise it may be absent
    cy.get('body').then(($body) => {
      if ($body.find('[data-test=nav-top-notifications-count]').length) {
        getBadgeCount().should('eq', 0);
      }
    });

    // The list should be empty and show the empty state illustration
    cy.getBySel('notifications-list').should('not.exist');
    cy.getBySel('empty-list').should('be.visible');
  });

  it('creates a like notification for the transaction owner', () => {
    // -----------------------------------------------------------------
    // 1️⃣  Log in as User B (the actor) and like a transaction that belongs to User A
    // -----------------------------------------------------------------
    cy.server();
    cy.route('POST', '/likes').as('likeTransaction');
    cy.route('GET', '/notifications').as('fetchNotifications');

    login(userB.username);

    // Navigate to the public transactions tab (any transaction visible to both users)
    cy.getBySel('nav-top-new-transaction').should('be.visible'); // ensure UI is ready
    cy.visit('/transactions/public');

    // Pick the first transaction in the list
    cy.getBySelLike('transaction-item')
      .first()
      .as('targetTransaction');

    // Capture the transaction owner (displayed in the UI) to assert later
    cy.get('@targetTransaction')
      .find('[data-test=transaction-item-owner]')
      .invoke('text')
      .as('transactionOwner');

    // Click the like button inside that transaction item
    cy.get('@targetTransaction')
      .find('[data-test=transaction-like-button]')
      .click({ force: true });

    cy.wait('@likeTransaction').its('status').should('eq', 200);

    // -----------------------------------------------------------------
    // 2️⃣  Log out User B and log in as User A (the notification recipient)
    // -----------------------------------------------------------------
    cy.logoutByXstate();
    login(userA.username);

    // Verify badge count increased to 1
    getBadgeCount().should('eq', 1);

    // Open the notifications page
    cy.getBySel('nav-top-notifications-link').click();
    cy.wait('@fetchNotifications');

    // -----------------------------------------------------------------
    // 3️⃣  Verify the newly created like notification appears
    // -----------------------------------------------------------------
    cy.get('@transactionOwner').then((owner) => {
      const expectedText = `${owner.trim()} liked a transaction.`;
      cy.getBySelLike('notification-list-item')
        .should('have.length.at.least', 1)
        .first()
        .should('contain', expectedText)
        .as('newNotification');
    });

    // -----------------------------------------------------------------
    // 4️⃣  Dismiss the notification and ensure UI updates
    // -----------------------------------------------------------------
    cy.get('@newNotification')
      .invoke('attr', 'data-test')
      .then((attr) => {
        // attr looks like "notification-list-item-<id>"
        const id = attr?.replace('notification-list-item-', '');
        if (!id) return;

        // Click the dismiss button (different markup on xs vs larger screens)
        cy.getBySel(`notification-mark-read-${id}`).click({ force: true });
      });

    // After dismissal the badge should go back to 0
    getBadgeCount().should('eq', 0);

    // The dismissed notification should no longer be in the list
    cy.getBySelLike('notification-list-item').should('have.length', 0);
    cy.getBySel('empty-list').should('be.visible');
  });
});
