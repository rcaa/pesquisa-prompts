/// <reference types="cypress" />

/**
 * Cypress Real World App – Notifications feature tests
 *
 * This suite validates:
 *  1. Unread notifications badge count appears correctly after seeding.
 *  2. The notifications page lists unread items and allows dismissing them.
 *  3. A notification is generated when another user likes a transaction.
 *
 * The tests rely on the custom commands defined in `cypress/support/commands.ts`
 * and the database task helpers from `cypress/plugins/index.ts`.
 */

describe('Notifications Feature', () => {
  // Users defined in the seed data (adjust if your seed uses different usernames)
  const userA = 'testuser1';
  const userB = 'testuser2';
  const defaultPassword = Cypress.env('defaultPassword');

  /**
   * Seed the database once before the whole suite runs.
   * The `db:seed` task clears existing data and inserts a fresh data set.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Ensure each test starts from a clean authenticated state.
   * `cy.login` uses the UI flow and stores the session cookie.
   */
  beforeEach(() => {
    cy.login(userA, defaultPassword);
    cy.visit('/');
  });

  /**
   * Helper to read the numeric badge count from the top‑right notifications icon.
   */
  const getBadgeCount = (): Cypress.Chainable<number> => {
    return cy
      .getBySel('nav-top-notifications-count')
      .should('be.visible')
      .invoke('text')
      .then((txt) => {
        const count = parseInt(txt, 10);
        // If the badge is empty Cypress returns an empty string – treat it as 0
        return Number.isNaN(count) ? 0 : count;
      });
  };

  it('displays an unread notifications badge count after seeding', () => {
    // The badge should be present and show a number greater than zero
    getBadgeCount().should((count) => {
      expect(count, 'unread notifications badge count').to.be.greaterThan(0);
    });
  });

  it('shows a list of unread notifications and allows dismissing them', () => {
    // Capture the initial badge count for later comparison
    let initialCount = 0;

    getBadgeCount().then((cnt) => {
      initialCount = cnt;
    });

    // Open the notifications page
    cy.getBySel('nav-top-notifications-link').click();
    cy.url().should('include', '/notifications');

    // Verify the list component renders
    cy.get('[data-test=notifications-list]').should('exist');

    // At least one notification should be present
    cy.get('[data-test^=notification-list-item-]')
      .should('have.length.at.least', 1)
      .as('notificationItems');

    // Dismiss the first notification (the UI uses the same data-test for both
    // mobile (IconButton) and desktop (Button) variants)
    cy.get('[data-test^=notification-mark-read-]')
      .first()
      .as('firstDismiss')
      .click();

    // Wait for the PATCH request that marks the notification as read
    cy.server();
    cy.route('PATCH', '/notifications/*').as('patchNotification');
    cy.wait('@patchNotification');

    // The dismissed notification should be removed from the list
    cy.get('@firstDismiss')
      .invoke('attr', 'data-test')
      .then((attr) => {
        const dismissedId = attr?.replace('notification-mark-read-', '');
        cy.get(`[data-test=notification-list-item-${dismissedId}]`).should('not.exist');
      });

    // Badge count should decrement by one
    getBadgeCount().should((newCount) => {
      expect(newCount, 'badge count after dismiss')
        .to.equal(initialCount - 1);
    });
  });

  it('creates a like notification when another user likes a transaction', () => {
    // -----------------------------------------------------------------------
    // 1️⃣  Find a transaction that belongs to userA (sender) – we need its id.
    // -----------------------------------------------------------------------
    cy.database('find:database', 'transactions', { senderUsername: userA }).then(
      (transaction: any) => {
        const transactionId = transaction.id;
        expect(transactionId, 'found transaction id').to.be.a('string');

        // -----------------------------------------------------------------------
        // 2️⃣  Switch to userB, like the transaction, then switch back to userA.
        // -----------------------------------------------------------------------
        cy.switchUser(userB).then(() => {
          // Navigate directly to the transaction detail page
          cy.visit(`/transaction/${transactionId}`);

          // The like button uses a data-test attribute – adjust if the selector differs
          cy.getBySel('transaction-like-button').click();

          // Ensure the like request succeeded (the app sends a POST to /likes)
          cy.server();
          cy.route('POST', '/likes').as('postLike');
          cy.wait('@postLike');
        });

        // Switch back to the original user (userA) to verify the notification
        cy.switchUser(userA).then(() => {
          // Capture badge count before the notification appears
          getBadgeCount().then((countBefore) => {
            // Refresh the notifications badge by revisiting the home page
            cy.visit('/');
            // The badge should now be greater than the previous count
            getBadgeCount().should((countAfter) => {
              expect(countAfter, 'badge count after like')
                .to.be.greaterThan(countBefore);
            });

            // Open the notifications page and verify the new entry exists
            cy.getBySel('nav-top-notifications-link').click();
            cy.url().should('include', '/notifications');

            // The newest notification should contain the expected text
            cy.get('[data-test^=notification-list-item-]')
              .first()
              .should('contain.text', `${userB} liked a transaction`);
          });
        });
      }
    );
  });
});
