/// <reference types="cypress" />

/**
 * Cypress Real World App – Notifications feature tests
 *
 * Covers:
 *  1. Unread notifications badge count reflects the DB state.
 *  2. Clicking the notifications icon shows the list with the correct number of items.
 *  3. Dismissing a notification removes it from the UI and updates the badge count.
 *
 * Uses the custom commands defined in `cypress/support/commands.ts` and the
 * database tasks defined in `cypress/plugins/index.ts`.
 */

describe('Notifications', () => {
  // -------------------------------------------------------------------------
  // Global test setup
  // -------------------------------------------------------------------------
  before(() => {
    // Reset the DB to a known state before the whole suite runs
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Log in via the API (fast & bypasses UI) and store the logged‑in user id
    cy.loginByApi('testuser').then((resp) => {
      const userId = resp.body.user.id;
      cy.wrap(userId).as('userId');
    });

    // Ensure we start from the home page with a desktop viewport
    cy.viewport(1280, 1000);
    cy.visit('/');
  });

  // -------------------------------------------------------------------------
  // Helper – fetch unread notifications for the current user from the DB
  // -------------------------------------------------------------------------
  const getUnreadNotifications = (userId: string) => {
    return cy
      .task<any[]>('filter:database', {
        entity: 'notifications',
        query: { userId, isRead: false },
      })
      .then((notifications) => notifications);
  };

  // -------------------------------------------------------------------------
  // Test 1 – badge count matches unread notifications in the DB
  // -------------------------------------------------------------------------
  it('shows the correct unread notifications badge count', function () {
    // Grab the unread notifications directly from the DB
    getUnreadNotifications(this.userId).then((notifications) => {
      const unreadCount = notifications.length;

      // The badge is rendered in the top navigation bar
      cy.getBySel('nav-top-notifications-count')
        .should('be.visible')
        .and('contain', unreadCount);
    });
  });

  // -------------------------------------------------------------------------
  // Test 2 – opening the notifications page displays the list
  // -------------------------------------------------------------------------
  it('displays a list of unread notifications when the notifications icon is clicked', function () {
    // Get the expected count first
    getUnreadNotifications(this.userId).then((notifications) => {
      const unreadCount = notifications.length;

      // Open the notifications page via the top‑right icon
      cy.getBySel('nav-top-notifications-link').click();

      // Verify the list container exists
      cy.getBySel('notifications-list').should('exist');

      // Verify the number of rendered items matches the DB count
      cy.get('[data-test^="notification-list-item-"]')
        .should('have.length', unreadCount);
    });
  });

  // -------------------------------------------------------------------------
  // Test 3 – dismissing a notification updates UI and badge count
  // -------------------------------------------------------------------------
  it('allows a user to dismiss a notification, removing it from the list and updating the badge', function () {
    // First, navigate to the notifications page
    cy.getBySel('nav-top-notifications-link').click();

    // Capture the first notification id from the rendered list
    cy.get('[data-test^="notification-list-item-"]')
      .first()
      .invoke('attr', 'data-test')
      .then((attr) => {
        const notificationId = attr!.replace('notification-list-item-', '');

        // Store the id for later assertions
        cy.wrap(notificationId).as('notificationId');

        // Click the dismiss button (same data‑test attribute for both breakpoints)
        cy.get(`[data-test="notification-mark-read-${notificationId}"]`).click();

        // The item should disappear from the list
        cy.get(`[data-test="notification-list-item-${notificationId}"]`).should('not.exist');

        // Verify the badge count decreased by one
        // Re‑query the DB to get the new unread count
        getUnreadNotifications(this.userId).then((notifications) => {
          const newCount = notifications.length;
          cy.getBySel('nav-top-notifications-count')
            .should('contain', newCount);
        });
      });

    // Reload the page to ensure the change persisted
    cy.reload();

    // The dismissed notification must still be absent
    cy.get('@notificationId').then((id) => {
      cy.get(`[data-test="notification-list-item-${id}"]`).should('not.exist');
    });
  });
});
