describe("Transaction Feeds", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions*").as("personalTransactions");
    cy.route("GET", "/transactions/public*").as("publicTransactions");
    cy.route("GET", "/transactions/contacts*").as("contactsTransactions");

    cy.database("find", "users").then((user: any) => {
      cy.loginByXstate(user.username);
    });
  });

  context("Feed Navigation", () => {
    it("browses between public, contacts, and personal transaction feeds", () => {
      // Starts on Public (Everyone) feed
      cy.location("pathname").should("match", /(\/|\/public)$/);
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // Friends / Contacts feed
      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@contactsTransactions");
      cy.location("pathname").should("equal", "/contacts");
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // Mine / Personal feed
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");
      cy.location("pathname").should("equal", "/personal");
      cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // Returns to Everyone / Public feed
      cy.getBySel("nav-public-tab").click();
      cy.wait("@publicTransactions");
      cy.location("pathname").should("match", /(\/|\/public)$/);
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });
  });

  context("Feed Pagination", () => {
    it("renders next page of transactions on public feed", () => {
      cy.getBySelLike("transaction-item")
        .should("have.length.greaterThan", 0)
        .then(($items) => {
          const initialCount = $items.length;
          cy.nextTransactionFeedPage("publicTransactionService", 2);
          cy.wait("@publicTransactions");
          cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
        });
    });

    it("renders next page of transactions on contacts feed", () => {
      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@contactsTransactions");

      cy.getBySelLike("transaction-item")
        .should("have.length.greaterThan", 0)
        .then(($items) => {
          const initialCount = $items.length;
          cy.nextTransactionFeedPage("contactsTransactionService", 2);
          cy.wait("@contactsTransactions");
          cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
        });
    });

    it("renders next page of transactions on personal feed", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");

      cy.getBySelLike("transaction-item")
        .should("have.length.greaterThan", 0)
        .then(($items) => {
          const initialCount = $items.length;
          cy.nextTransactionFeedPage("personalTransactionService", 2);
          cy.wait("@personalTransactions");
          cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
        });
    });
  });

  context("Transaction Filters", () => {
    it("filters transaction feed by date range and clears the filter", () => {
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      const startDate = new Date("Jan 01 2020");
      const endDate = new Date("Jan 15 2020");

      cy.pickDateRange(startDate, endDate);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");

      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
    });

    it("filters transaction feed by amount range and clears the filter", () => {
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      cy.setTransactionAmountRange(50, 550);
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "$50 - $550");

      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "$0 - $1,000");
    });

    it("filters transaction feed by both date range and amount range", () => {
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      const startDate = new Date("Jan 01 2020");
      const endDate = new Date("Jan 15 2020");

      cy.pickDateRange(startDate, endDate);
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");

      cy.setTransactionAmountRange(50, 550);
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "$50 - $550");

      // Reset filters
      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");

      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "$0 - $1,000");
    });
  });

  context("Transaction Detail Navigation", () => {
    it("navigates to transaction detail view on clicking a transaction item", () => {
      cy.getBySelLike("transaction-item").first().click();
      cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
      cy.getBySel("transaction-detail-header").should("be.visible");
    });
  });

  context("Mobile Resolution Filter Drawers", () => {
    beforeEach(() => {
      cy.viewport("iphone-6");
    });

    it("opens and closes the date range filter drawer on mobile", () => {
      cy.getBySel("transaction-list-filter-date-range-button").click();
      cy.getBySel("date-range-filter-drawer").should("be.visible");

      cy.getBySel("date-range-filter-drawer-close").click();
      cy.getBySel("date-range-filter-drawer").should("not.be.visible");
    });

    it("opens and closes the amount range filter drawer on mobile", () => {
      cy.getBySel("transaction-list-filter-amount-range-button").click();
      cy.getBySel("amount-range-filter-drawer").should("be.visible");

      cy.getBySel("amount-range-filter-drawer-close").click();
      cy.getBySel("amount-range-filter-drawer").should("not.be.visible");
    });
  });
});
