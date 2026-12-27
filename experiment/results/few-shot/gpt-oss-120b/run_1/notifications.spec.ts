/// <reference types="cypress" />

/**
 * Cypress Real World App – Notifications feature tests
 *
 * Covers:
 *  • Unread notifications badge count reflects backend state
 *  • Viewing the notifications list
 *  • Dismissing (mark‑as‑read) a notification updates UI and badge
 *  • Multiple notifications handling
 *
 * Uses the project's custom commands:
 *  • cy.login() – UI login (sets session cookie)
 *  • cy.getBySel() – data-test selector helper
 *  • cy.task('db:seed') – reseed the in‑memory DB before each spec
 */

describe('Notifications', () => {
  const username = 'testuser1';
  const password = Cypress.env('defaultPassword');

  /**
   * Helper – creates one or more unread notifications for the currently
   * logged‑in user via the backend bulk endpoint.
   *
   * @param items Array of notification payloads accepted by the API.
   */
  const createNotifications = (items: any[]) => {
    // The request automatically includes the session cookie set by cy.login()
    cy.request('POST', `${Cypress.env('apiUrl')}/notifications/bulk`, { items });
  };

  beforeEach(() => {
    // Reset DB to a known state and log in via the UI
    cy.task('db:seed');
    cy.login(username, password);
    // Ensure the home page is loaded before each test
    cy.visit('/');
    // Wait for the initial notifications fetch (triggered by NavBar)
    cy.server();
    cy.route('GET', '/notifications*').as('fetchNotifications');
    cy.wait('@fetchNotifications');
  });

  it('shows a badge with the correct unread count and displays the list', () => {
    // Initially there should be no badge (no unread notifications)
    cy.getBySel('nav-top-notifications-count').should('not.exist');

    // Create a single unread notification for the logged‑in user
    cy.server();
    cy.route('POST', '/notifications/bulk').as('createNotification');
    createNotifications([
      {
        type: 'LIKE',
        userFullName: 'John Doe',
        isRead: false,
      },
    ]);
    cy.wait('@createNotification');

    // Refresh to let the client fetch the new notifications
    cy.reload();

    // Badge should now display “1”
    cy.getBySel('nav-top-notifications-count')
      .should('be.visible')
      .and('contain', '1');

    // Open the notifications page
    cy.getBySel('nav-top-notifications-link').click();

    // Verify the list is rendered with exactly one item
    cy.getBySel('notifications-list').should('be.visible');
    cy.get('[data-test^=notification-list-item-]')
      .should('have.length', 1)
      .and('contain', 'John Doe');
  });

  it('dismisses a notification and updates the badge count', () => {
    // Seed two notifications so we can test decrementing the count
    cy.server();
    cy.route('POST', '/notifications/bulk').as('createNotifications');
    createNotifications([
      { type: 'LIKE', userFullName: 'Alice', isRead: false },
      { type: 'COMMENT', userFullName: 'Bob', isRead: false },
    ]);
    cy.wait('@createNotifications');

    // Reload to fetch them
    cy.reload();

    // Verify badge shows “2”
    cy.getBySel('nav-top-notifications-count')
      .should('be.visible')
      .and('contain', '2');

    // Open notifications page
    cy.getBySel('nav-top-notifications-link').click();

    // Ensure both notifications are present
    cy.get('[data-test^=notification-list-item-]').should('have.length', 2);

    // Dismiss the first notification (mark as read)
    cy.get('[data-test^=notification-mark-read-]').first().click();

    // The list should now contain only one item
    cy.get('[data-test^=notification-list-item-]').should('have.length', 1);

    // Badge count should decrement to “1”
    cy.getBySel('nav-top-notifications-count')
      .should('be.visible')
      .and('contain', '1');

    // Dismiss the remaining notification
    cy.get('[data-test^=notification-mark-read-]').first().click();

    // No notifications should remain
    cy.get('[data-test^=notification-list-item-]').should('have.length', 0);

    // Badge should disappear when there are no unread items
    cy.getBySel('nav-top-notifications-count').should('not.exist');
  });

  it('handles the empty state gracefully', () => {
    // Ensure there are no unread notifications for the user
    // (the seed creates none for this user)
    cy.getBySel('nav-top-notifications-count').should('not.exist');

    // Navigate to the notifications page directly
    cy.getBySel('nav-top-notifications-link').click();

    // The empty state component should be visible
    cy.get('[data-test=notifications-list]').should('not.exist');
    cy.contains('No notifications').should('be.visible');
  });
});
