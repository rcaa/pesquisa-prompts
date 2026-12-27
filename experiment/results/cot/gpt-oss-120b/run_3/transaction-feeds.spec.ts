/// <reference types="cypress" />

/**
 * Transaction Feeds Acceptance Tests
 *
 * Covers:
 *  - Public, Contacts and Personal transaction feeds
 *  - Pagination (next page request)
 *  - Date‑range filter (desktop popover & mobile drawer)
 *  - Amount‑range filter (desktop popover & mobile drawer)
 *  - Mobile drawer behaviour
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *  - cy.loginByXstate()
 *  - cy.setTransactionAmountRange()
 *  - cy.pickDateRange()
 *  - cy.database()
 *
 * The test data is seeded once before the suite runs.
 */

describe('Transaction Feeds', () => {
  const defaultUser = 'testuser1'; // seeded user (see testdata seed)
  const apiUrl = Cypress.env('apiUrl');

  // -------------------------------------------------------------------------
  // Global setup
  // -------------------------------------------------------------------------
  before(() => {
    // Seed the in‑memory DB with deterministic data
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Log in via the XState based flow (keeps the UI state consistent)
    cy.loginByXstate(defaultUser);
    // Start each test on the public feed
    cy.visit('/');
    // Ensure the navigation tabs are rendered
    cy.getBySel('nav-transaction-tabs').should('be.visible');
  });

  // -------------------------------------------------------------------------
  // Helper to intercept transaction list requests
  // -------------------------------------------------------------------------
  const interceptFeed = (alias: string, urlPattern: string) => {
    cy.server();
    cy.route('GET', urlPattern).as(alias);
  };

  // -------------------------------------------------------------------------
  // Public Feed
  // -------------------------------------------------------------------------
  it('shows public transactions and can paginate to the next page', () => {
    // Verify we are on the Public tab
    cy.getBySel('nav-public-tab')
      .should('have.attr', 'aria-selected', 'true')
      .and('contain', 'Everyone');

    // Intercept the first page request
    interceptFeed('publicFeedPage1', `${apiUrl}/transactions/public*`);

    // The initial request should be for page 1
    cy.wait('@publicFeedPage1').its('request.url').should('include', 'page=1');

    // At least one transaction should be rendered
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0)
      .as('firstPageItems');

    // Capture the number of items on page 1
    cy.get('@firstPageItems')
      .its('length')
      .then((firstCount) => {
        // Click the "Load More" button (if present) to fetch page 2
        // The button is rendered by the UI when `hasNextPages` is true.
        cy.getBySel('transaction-list-load-more')
          .should('be.visible')
          .click();

        // Intercept the second page request
        interceptFeed('publicFeedPage2', `${apiUrl}/transactions/public*`);
        cy.wait('@publicFeedPage2')
          .its('request.url')
          .should('include', 'page=2');

        // After loading page 2 we should have more items than before
        cy.getBySelLike('transaction-item')
          .its('length')
          .should('be.gt', firstCount);
      });
  });

  // -------------------------------------------------------------------------
  // Contacts Feed
  // -------------------------------------------------------------------------
  it('shows contacts transactions when the Contacts tab is selected', () => {
    // Switch to Contacts tab
    cy.getBySel('nav-contacts-tab')
      .should('be.visible')
      .click();

    // Verify tab state
    cy.getBySel('nav-contacts-tab')
      .should('have.attr', 'aria-selected', 'true');

    // Intercept contacts feed request
    interceptFeed('contactsFeed', `${apiUrl}/transactions/contacts*`);
    cy.wait('@contactsFeed')
      .its('request.url')
      .should('include', '/transactions/contacts');

    // Ensure at least one transaction is displayed
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  // -------------------------------------------------------------------------
  // Personal Feed
  // -------------------------------------------------------------------------
  it('shows personal transactions when the Mine tab is selected', () => {
    // Switch to Personal tab
    cy.getBySel('nav-personal-tab')
      .should('be.visible')
      .click();

    // Verify tab state
    cy.getBySel('nav-personal-tab')
      .should('have.attr', 'aria-selected', 'true');

    // Intercept personal feed request (the generic /transactions endpoint)
    interceptFeed('personalFeed', `${apiUrl}/transactions*`);
    cy.wait('@personalFeed')
      .its('request.url')
      .should('include', '/transactions')
      .and('not.include', '/contacts')
      .and('not.include', '/public');

    // Verify list items appear
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  // -------------------------------------------------------------------------
  // Date‑Range Filter (Desktop)
  // -------------------------------------------------------------------------
  it('filters transactions by date range using the desktop pop‑over', () => {
    // Ensure we are on a wide viewport (desktop)
    cy.viewport(1280, 1000);

    // Intercept the request that will contain the date range query params
    interceptFeed('dateFiltered', `${apiUrl}/transactions*`);

    // Open the date‑range filter pop‑over
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('be.visible')
      .click();

    // Choose a concrete range: 5 days ago → today
    const endDate = new Date(); // today
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - 5);

    // Use the custom command to pick the dates (it handles the calendar UI)
    cy.pickDateRange(startDate, endDate);

    // The request should now contain the ISO strings for start & end
    cy.wait('@dateFiltered')
      .its('request.url')
      .should('include', `dateRangeStart=${encodeURIComponent(startDate.toISOString())}`)
      .and('include', `dateRangeEnd=${encodeURIComponent(endDate.toISOString())}`);

    // The UI should reflect the selected range on the chip label
    const format = (d: Date) => Cypress._.padStart((d.getMonth() + 1).toString(), 2, '0') + '/' + Cypress._.padStart(d.getDate().toString(), 2, '0');
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('contain', `${format(startDate)} - ${format(endDate)}`);
  });

  // -------------------------------------------------------------------------
  // Date‑Range Filter (Mobile Drawer)
  // -------------------------------------------------------------------------
  it('opens the date‑range filter in a drawer on mobile', () => {
    // Switch to mobile viewport
    cy.viewport(375, 667); // iPhone X size

    // Open the date‑range filter (drawer should appear)
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('be.visible')
      .click();

    // Drawer should be present
    cy.getBySel('date-range-filter-drawer')
      .should('be.visible');

    // Close the drawer using the close button
    cy.getBySel('date-range-filter-drawer-close')
      .click()
      .should(() => {
        expect(Cypress.$('[data-test="date-range-filter-drawer"]')).to.have.length(0);
      });
  });

  // -------------------------------------------------------------------------
  // Amount‑Range Filter (Desktop)
  // -------------------------------------------------------------------------
  it('filters transactions by amount range using the desktop pop‑over', () => {
    // Ensure desktop viewport
    cy.viewport(1280, 1000);

    // Intercept the request that will contain the amount range query params
    interceptFeed('amountFiltered', `${apiUrl}/transactions*`);

    // Open the amount‑range filter pop‑over
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('be.visible')
      .click();

    // Set the range to 20 – 70 (the UI slider works on a 0‑100 scale)
    // The custom command works with the internal MUI Slider component.
    cy.setTransactionAmountRange(20, 70);

    // Verify the request includes the padded amount values (two‑digit strings)
    cy.wait('@amountFiltered')
      .its('request.url')
      .should('include', 'amountMin=20')
      .and('include', 'amountMax=70');

    // The chip label should now reflect the selected range
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain', 'Amount: $20 – $70');
  });

  // -------------------------------------------------------------------------
  // Amount‑Range Filter (Mobile Drawer)
  // -------------------------------------------------------------------------
  it('opens the amount‑range filter in a drawer on mobile and can clear it', () => {
    // Mobile viewport
    cy.viewport(375, 667);

    // Open the amount‑range filter (drawer should appear)
    cy.getBySel('transaction-list-filter-amount-range-button')
      .click();

    cy.getBySel('amount-range-filter-drawer')
      .should('be.visible');

    // Change the range to something else
    cy.setTransactionAmountRange(10, 30);

    // Verify the chip now shows the new range
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain', 'Amount: $10 – $30');

    // Click the clear button inside the drawer
    cy.getBySel('transaction-list-filter-amount-clear-button')
      .click();

    // The chip should revert to the default range (0 – 100)
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain', 'Amount: $0 – $100');

    // Close the drawer
    cy.getBySel('amount-range-filter-drawer-close')
      .click()
      .should(() => {
        expect(Cypress.$('[data-test="amount-range-filter-drawer"]')).to.have.length(0);
      });
  });

  // -------------------------------------------------------------------------
  // Reset Filters
  // -------------------------------------------------------------------------
  it('can reset date and amount filters', () => {
    // Desktop viewport for simplicity
    cy.viewport(1280, 1000);

    // Apply a date range
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 3);
    cy.pickDateRange(start, end);

    // Apply an amount range
    cy.setTransactionAmountRange(15, 45);

    // Verify both chips show the applied filters
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('contain', `${start.getMonth() + 1}/${start.getDate()}`);
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain', 'Amount: $15 – $45');

    // Reset date filter via its clear icon
    cy.getBySel('transaction-list-filter-date-clear-button')
      .click();

    // Reset amount filter via its clear button (inside the pop‑over)
    cy.getBySel('transaction-list-filter-amount-range-button')
      .click(); // open pop‑over
    cy.getBySel('transaction-list-filter-amount-clear-button')
      .click();

    // Both chips should now display the default "ALL" / full range
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('contain', 'Date: ALL');
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain', 'Amount: $0 – $100');
  });
});
