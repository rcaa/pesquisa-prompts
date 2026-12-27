/// <reference types="cypress" />

/**
 * Cypress Real World App – Notifications feature tests
 *
 * This suite validates:
 *  1. Unread notifications are displayed and badge count matches the backend.
 *  2. Dismissing a notification updates UI and badge count.
 *  3. Empty state is shown when there are no unread notifications.
 *
 * The tests rely on the custom commands defined in `cypress/support/commands.ts`
 * and the database tasks defined in `cypress/plugins/index.ts`.
 */

describe('Notifications', () => {
  // Seed the database once for the whole suite
  before(() => {
    cy.task('db:seed');
  });

  // Before each test we log in via the API and store the current user id
  beforeEach(function () {
    // Grab any seeded user – the first one is sufficient for our tests
    cy.database('find:database', 'users', {})
      .then((users: any[]) => {
        const user = users[0];
        // Log in via API (sets auth cookie for subsequent requests)
        return cy.loginByApi(user.username, Cypress.env('defaultPassword')).then((resp) => {
          // Store the user id for later assertions
          cy.wrap(user.id).as('currentUserId');
        });
      });
  });

  /**
   * Helper to fetch unread notifications for the currently logged‑in user
   */
  const fetchUnreadNotifications = (userId: string | number) => {
    return cy
      .database('find:database', 'notifications', { userId, isRead: false })
      .then((notifications: any[]) => notifications);
  };

  it('displays unread notifications and badge count matches backend', function () {
    // Ensure we have the user id from the beforeEach hook
    cy.get<string | number>('@currentUserId').then((userId) => {
      // Get unread notifications directly from the DB
      fetchUnreadNotifications(userId).then((notifications) => {
        const unreadCount = notifications.length;

        // Visit the home page (any page that renders the NavBar)
        cy.visit('/');

        // Badge should reflect the number of unread notifications
        cy.get('[data-test="nav-top-notifications-count"]')
          .should('be.visible')
          .and('have.text', `${unreadCount}`);

        // Navigate to the notifications page
        cy.get('[data-test="nav-top-notifications-link"]').click();

        // Verify the list renders the correct number of items
        if (unreadCount > 0) {
          cy.get('[data-test="notifications-list"]').within(() => {
            cy.get('[data-test^="notification-list-item-"]').should(
              'have.length',
              unreadCount,
            );
          });
        } else {
          // When there are no notifications the list should not exist
          cy.get('[data-test="notifications-list"]').should('not.exist');
        }
      });
    });
  });

  it('dismisses a notification and updates badge count', function () {
    cy.get<string | number>('@currentUserId').then((userId) => {
      // Ensure there is at least one unread notification
      fetchUnreadNotifications(userId).then((notifications) => {
        expect(notifications.length).to.be.greaterThan(0);

        const firstNotification = notifications[0];
        const notificationId = firstNotification.id;

        // Go to the notifications page
        cy.visit('/notifications');

        // Verify the notification item exists before dismissal
        cy.get(`[data-test="notification-list-item-${notificationId}"]`).should('exist');

        // Click the dismiss button (different UI for xs breakpoint, but selector is the same)
        cy.get(`[data-test="notification-mark-read-${notificationId}"]`).click();

        // The item should be removed from the DOM
        cy.get(`[data-test="notification-list-item-${notificationId}"]`).should('not.exist');

        // Badge count should decrement by one
        fetchUnreadNotifications(userId).then((remaining) => {
          const expectedCount = remaining.length;
          cy.get('[data-test="nav-top-notifications-count"]')
            .should('have.text', `${expectedCount}`);
        });
      });
    });
  });

  it('shows empty state when there are no unread notifications', function () {
    cy.get<string | number>('@currentUserId').then((userId) => {
      // Mark all unread notifications as read via the API
      fetchUnreadNotifications(userId).then((notifications) => {
        if (notifications.length > 0) {
          notifications.forEach((n) => {
            cy.request('PATCH', `${Cypress.env('apiUrl')}/notifications/${n.id}`, {
              isRead: true,
            });
          });
        }
      });

      // Visit the notifications page
      cy.visit('/notifications');

      // No notification items should be rendered
      cy.get('[data-test^="notification-list-item-"]').should('have.length', 0);

      // The empty list illustration should be visible (the SVG has a unique viewBox)
      cy.get('svg')
        .should('be.visible')
        .and(($svg) => {
          // Basic sanity check that we are seeing the reminders illustration
          const viewBox = $svg.attr('viewBox');
          expect(viewBox).to.exist;
        });
    });
  });
});
