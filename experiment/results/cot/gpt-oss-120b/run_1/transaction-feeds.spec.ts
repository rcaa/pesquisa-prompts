/// <reference types="cypress" />

/**
 * Cypress Real World App – Transaction Feeds Acceptance Tests
 *
 * This spec validates the core user‑facing flows for the public, contacts and
 * personal transaction feeds, including pagination, navigation drawer handling
 * on mobile, and the date‑range & amount‑range filters.
 *
 * The test suite relies exclusively on the helpers and custom commands that
 * are already part of the project (see `cypress/support/commands.ts` and
 * `cypress/support/utils.ts`).
 */

describe('Transaction Feeds', () => {
  const defaultUser = 'testuser1';
  const defaultPassword = Cypress.env('defaultPassword');

  /**
   * Seed the in‑memory DB and log in before every test.
   * The `db:seed` task clears any previous state and repopulates the DB with
   * deterministic test data (see `backend/testdata-routes.ts`).
   */
  beforeEach(() => {
    // Reset DB
    cy.task('db:seed');

    // Log in via XState (fast, no UI needed)
    cy.loginByXstate(defaultUser, defaultPassword);
  });

  /**
   * Helper to assert that at least one transaction item is rendered.
   */
  const expectAtLeastOneTransaction = () => {
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  };

  /**
   * ------------------------------------------------------------------------
   * 1. Navigation between feeds (Public → Contacts → Personal)
   * ------------------------------------------------------------------------
   */
  describe('Feed navigation', () => {
    it('shows the public feed by default and can navigate to contacts and personal feeds', () => {
      // Start on the root – public feed
      cy.visit('/');
      cy.location('pathname').should('eq', '/');

      // Public feed should be visible
      cy.getBySel('nav-public-tab')
        .should('have.attr', 'aria-selected', 'true');
      expectAtLeastOneTransaction();

      // Switch to contacts feed
      cy.getBySel('nav-contacts-tab').click();
      cy.location('pathname').should('eq', '/contacts');
      cy.getBySel('nav-contacts-tab')
        .should('have.attr', 'aria-selected', 'true');
      expectAtLeastOneTransaction();

      // Switch to personal feed
      cy.getBySel('nav-personal-tab').click();
      cy.location('pathname').should('eq', '/personal');
      cy.getBySel('nav-personal-tab')
        .should('have.attr', 'aria-selected', 'true');
      expectAtLeastOneTransaction();
    });
  });

  /**
   * ------------------------------------------------------------------------
   * 2. Pagination – loading the next page of a feed
   * ------------------------------------------------------------------------
   *
   * The UI uses XState services to fetch pages. The custom command
   * `nextTransactionFeedPage(service, page)` triggers the fetch directly.
   * After the fetch we assert that the number of rendered items grows.
   */
  describe('Pagination', () => {
    const serviceMap = {
      public: 'transactionPublicListService',
      contacts: 'transactionContactsListService',
      personal: 'transactionPersonalListService',
    };

    const testPagination = (feed: keyof typeof serviceMap, path: string) => {
      cy.visit(path);
      // Capture initial count
      cy.getBySelLike('transaction-item')
        .its('length')
        .as('initialCount');

      // Request next page (page 2)
      cy.nextTransactionFeedPage(serviceMap[feed], 2);

      // After fetch, the list should contain more items than before
      cy.get('@initialCount').then((initial) => {
        cy.getBySelLike('transaction-item')
          .its('length')
          .should('be.gt', initial as number);
      });
    };

    it('loads next page in the public feed', () => {
      testPagination('public', '/');
    });

    it('loads next page in the contacts feed', () => {
      testPagination('contacts', '/contacts');
    });

    it('loads next page in the personal feed', () => {
      testPagination('personal', '/personal');
    });
  });

  /**
   * ------------------------------------------------------------------------
   * 3. Date‑range filter
   * ------------------------------------------------------------------------
   *
   * The filter is opened via a chip button, a calendar drawer/popover appears,
   * and the user selects a start and end date. The custom command `pickDateRange`
   * abstracts the interaction.
   */
  describe('Date‑range filter', () => {
    const openDateFilter = () => {
      cy.getBySel('transaction-list-filter-date-range-button')
        .should('be.visible')
        .click({ force: true });
    };

    it('applies a date range and displays the selected range in the chip', () => {
      cy.visit('/');
      openDateFilter();

      // Choose a range: 5 days ago → today
      const start = new Date();
      start.setDate(start.getDate() - 5);
      const end = new Date();

      cy.pickDateRange(start, end);

      // The chip label should now contain the formatted dates
      const format = (d: Date) =>
        Cypress._.padStart((d.getMonth() + 1).toString(), 2, '0') +
        '/' +
        Cypress._.padStart(d.getDate().toString(), 2, '0') +
        '/' +
        d.getFullYear();

      const expectedLabel = `Date: ${format(start)} - ${format(end)}`;
      cy.getBySel('transaction-list-filter-date-range-button')
        .should('contain', expectedLabel);
    });

    it('clears the date range filter', () => {
      cy.visit('/');
      openDateFilter();

      const start = new Date();
      start.setDate(start.getDate() - 3);
      const end = new Date();

      cy.pickDateRange(start, end);

      // Clear button appears inside the chip
      cy.getBySel('transaction-list-filter-date-clear-button')
        .should('be.visible')
        .click({ force: true });

      // Chip should revert to the default "Date: ALL"
      cy.getBySel('transaction-list-filter-date-range-button')
        .should('contain', 'Date: ALL');
    });
  });

  /**
   * ------------------------------------------------------------------------
   * 4. Amount‑range filter
   * ------------------------------------------------------------------------
   *
   * The amount filter uses a Material‑UI Slider. The helper command
   * `setTransactionAmountRange(min, max)` directly invokes the slider’s
   * `onChange` handler.
   */
  describe('Amount‑range filter', () => {
    it('sets a custom amount range and reflects it in the chip label', () => {
      cy.visit('/');
      // Set range 20 → 70 (the command expects values in the 0‑100 scale)
      cy.setTransactionAmountRange(20, 70);

      // The chip label should display the new range
      cy.getBySel('transaction-list-filter-amount-range-button')
        .should('contain', 'Amount: $20 – $70');
    });

    it('clears the amount range filter', () => {
      cy.visit('/');
      cy.setTransactionAmountRange(10, 40);

      // Click the clear icon on the chip
      cy.getBySel('transaction-list-filter-amount-range-button')
        .find('[data-test="transaction-list-filter-amount-clear-button"]')
        .click({ force: true });

      // After clearing, the chip should show the initial range (0 – 100)
      cy.getBySel('transaction-list-filter-amount-range-button')
        .should('contain', 'Amount: $0 – $100');
    });
  });

  /**
   * ------------------------------------------------------------------------
   * 5. Mobile drawer behavior for filters
   * ------------------------------------------------------------------------
   *
   * When the viewport width is below the mobile breakpoint (414px), the
   * date‑range and amount‑range filters are rendered inside a Drawer instead
   * of a Popover. This test forces a mobile viewport and verifies that the
   * Drawer opens and can be closed.
   */
  describe('Mobile drawer behavior', () => {
    beforeEach(() => {
      // Mobile viewport (width < 414)
      cy.viewport(375, 667);
    });

    it('opens and closes the date‑range filter drawer', () => {
      cy.visit('/');
      cy.getBySel('transaction-list-filter-date-range-button')
        .click({ force: true });

      // Drawer should be visible
      cy.get('[data-test="date-range-filter-drawer"]')
        .should('be.visible');

      // Close drawer
      cy.get('[data-test="date-range-filter-drawer-close"]')
        .click({ force: true });

      cy.get('[data-test="date-range-filter-drawer"]')
        .should('not.be.visible');
    });

    it('opens and closes the amount‑range filter drawer', () => {
      cy.visit('/');
      cy.getBySel('transaction-list-filter-amount-range-button')
        .click({ force: true });

      // Drawer should be visible
      cy.get('[data-test="amount-range-filter-drawer"]')
        .should('be.visible');

      // Close drawer
      cy.get('[data-test="amount-range-filter-drawer-close"]')
        .click({ force: true });

      cy.get('[data-test="amount-range-filter-drawer"]')
        .should('not.be.visible');
    });
  });
});
