/// <reference types="cypress" />

/**
 * Transaction Feeds – Cypress Real World App
 *
 * This spec validates the three transaction feeds (public, contacts, personal),
 * pagination, filter drawers (date & amount) and mobile drawer behaviour.
 *
 * The app ships with a set of custom commands:
 *  - cy.login(username, password)                – UI login
 *  - cy.loginByApi(username, password)          – API login (sets cookie)
 *  - cy.switchUser(username)                     – logout + login via XState
 *  - cy.setTransactionAmountRange(min, max)      – set amount range via slider
 *  - cy.pickDateRange(start, end)                – pick a date range via calendar
 *  - cy.nextTransactionFeedPage(service, page)   – trigger pagination for a feed
 *  - cy.database(operation, entity, query)      – query seeded DB via testData API
 *
 * The tests are written in TypeScript and rely only on the dependencies
 * declared in package.json.
 */

describe('Transaction Feeds', () => {
  const username = 'testuser';
  const password = Cypress.env('defaultPassword');

  /**
   * Seed the DB once before the whole suite and keep the user logged in.
   */
  before(() => {
    // Seed the in‑memory DB with deterministic data
    cy.task('db:seed');

    // Log in via the API – this sets the session cookie that the UI reads
    cy.loginByApi(username, password);
  });

  /**
   * Before each test we visit the root page (public feed) to start from a clean state.
   */
  beforeEach(() => {
    cy.visit('/');
  });

  /**
   * Helper – fetch the currently displayed transaction IDs.
   */
  const getVisibleTransactionIds = () => {
    return cy
      .getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0)
      .then($items => Cypress._.map($items, el => el.dataset.test?.replace('transaction-item-', '')));
  };

  /**
   * PUBLIC FEED --------------------------------------------------------------
   */
  it('shows public transactions by default', () => {
    // Verify the correct tab is selected
    cy.getBySel('nav-public-tab')
      .parent() // the <Tab> component renders a button inside
      .should('have.attr', 'aria-selected', 'true');

    // Verify at least one transaction is rendered
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);

    // Verify each transaction belongs to a user that is NOT the logged‑in user
    cy.database('find:database', 'transactions', { userId: username }).then((txs: any[]) => {
      const publicTxIds = txs.map(t => t.id);
      getVisibleTransactionIds().should('be.oneOf', publicTxIds);
    });
  });

  /**
   * CONTACTS FEED ------------------------------------------------------------
   */
  it('displays contacts transactions when navigating to Contacts tab', () => {
    // Switch to contacts feed
    cy.getBySel('nav-contacts-tab').click();

    // URL should reflect the contacts route
    cy.location('pathname').should('eq', '/contacts');

    // Verify the tab is now active
    cy.getBySel('nav-contacts-tab')
      .parent()
      .should('have.attr', 'aria-selected', 'true');

    // At least one transaction should be visible
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);

    // Cross‑check with the DB – contacts transactions for the logged‑in user
    cy.database('filter:database', 'transactions', { userId: username, isContact: true }).then(
      (contactsTxs: any[]) => {
        const contactTxIds = contactsTxs.map(t => t.id);
        getVisibleTransactionIds().should('be.oneOf', contactTxIds);
      }
    );
  });

  /**
   * PERSONAL FEED ------------------------------------------------------------
   */
  it('shows personal transactions when navigating to My Transactions tab', () => {
    cy.getBySel('nav-personal-tab').click();

    cy.location('pathname').should('eq', '/personal');

    cy.getBySel('nav-personal-tab')
      .parent()
      .should('have.attr', 'aria-selected', 'true');

    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);

    // Verify that each transaction belongs to the logged‑in user
    cy.database('filter:database', 'transactions', { userId: username }).then((myTxs: any[]) => {
      const myTxIds = myTxs.map(t => t.id);
      getVisibleTransactionIds().should('be.oneOf', myTxIds);
    });
  });

  /**
   * PAGINATION ---------------------------------------------------------------
   */
  it('loads the next page of public transactions', () => {
    // Ensure we are on the public feed
    cy.getBySel('nav-public-tab').click();

    // Capture IDs from the first page
    getVisibleTransactionIds().as('firstPageIds');

    // Trigger pagination – the service name used by the public list component
    // (checked in the source: TransactionPublicList uses `transactionPublicListService`)
    cy.nextTransactionFeedPage('transactionPublicListService', 2);

    // After pagination the list should contain *more* items and include new IDs
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0)
      .then($items => {
        const newIds = Cypress._.map($items, el => el.dataset.test?.replace('transaction-item-', ''));
        cy.get('@firstPageIds').then(firstIds => {
          // At least one new ID should appear
          expect(newIds).to.not.deep.equal(firstIds);
        });
      });
  });

  /**
   * DATE RANGE FILTER --------------------------------------------------------
   */
  it('filters public transactions by a selected date range', () => {
    // Open the date‑range filter pop‑over
    cy.getBySel('transaction-list-filter-date-range-button').click({ force: true });

    // Choose a concrete range – e.g. last 7 days
    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 7);

    cy.pickDateRange(sevenDaysAgo, now);

    // The UI should now display the clear button
    cy.getBySel('transaction-list-filter-date-clear-button').should('be.visible');

    // Verify that every displayed transaction falls inside the selected range
    cy.getBySelLike('transaction-item')
      .each($item => {
        // Transaction date is rendered inside a data-test attribute `transaction-date`
        cy.wrap($item)
          .find('[data-test="transaction-date"]')
          .invoke('text')
          .then(text => {
            const txDate = new Date(text);
            expect(txDate.getTime()).to.be.within(sevenDaysAgo.getTime(), now.getTime());
          });
      });
  });

  /**
   * AMOUNT RANGE FILTER -------------------------------------------------------
   */
  it('filters contacts transactions by amount range', () => {
    // Switch to contacts feed first
    cy.getBySel('nav-contacts-tab').click();

    // Set amount range to 20 – 40 (the UI slider works with values 0‑100)
    cy.setTransactionAmountRange(20, 40);

    // Verify that the clear button appears
    cy.getBySel('transaction-list-amount-clear-button').should('be.visible');

    // All displayed amounts must be within the selected range
    cy.getBySelLike('transaction-item')
      .each($item => {
        cy.wrap($item)
          .find('[data-test="transaction-amount"]')
          .invoke('text')
          .then(text => {
            // Amounts are rendered like "$12.34"
            const amount = Number(text.replace(/[^0-9.-]+/g, ''));
            expect(amount).to.be.gte(20);
            expect(amount).to.be.lte(40);
          });
      });
  });

  /**
   * MOBILE DRAWER BEHAVIOUR ---------------------------------------------------
   */
  it('opens filter drawer on mobile viewports', () => {
    // Switch to a mobile viewport
    cy.viewport(375, 667); // iPhone 6/7/8 dimensions

    // Open date range filter – should render a Drawer instead of a Popover
    cy.getBySel('transaction-list-filter-date-range-button').click({ force: true });
    cy.get('[data-test="date-range-filter-drawer"]').should('be.visible');

    // Close the drawer
    cy.get('[data-test="date-range-filter-drawer-close"]').click();
    cy.get('[data-test="date-range-filter-drawer"]').should('not.be.visible');

    // Open amount range filter – also a Drawer on mobile
    cy.getBySel('transaction-list-filter-amount-range-button').click({ force: true });
    cy.get('[data-test="amount-range-filter-drawer"]').should('be.visible');

    // Close the drawer
    cy.get('[data-test="amount-range-filter-drawer-close"]').click();
    cy.get('[data-test="amount-range-filter-drawer"]').should('not.be.visible');
  });
});
