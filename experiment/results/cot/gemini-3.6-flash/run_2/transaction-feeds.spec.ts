describe("Transaction Feeds", () => {
  const defaultUser = "Katharina_Bernier";

  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate(defaultUser);
  });

  context("Feed Navigation Tabs", () => {
    it("renders the public transaction feed by default", () => {
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.location("pathname").should("be.oneOf", ["/", "/public"]);
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });

    it("navigates to Friends feed when clicking Friends tab", () => {
      cy.getBySel("nav-contacts-tab").click();
      cy.location("pathname").should("equal", "/contacts");
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });

    it("navigates to Personal feed when clicking Mine tab", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.location("pathname").should("equal", "/personal");
      cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });

    it("allows switching back to Everyone feed after viewing personal feed", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.location("pathname").should("equal", "/personal");

      cy.getBySel("nav-public-tab").click();
      cy.location("pathname").should("equal", "/");
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });
  });

  context("Filtering Transactions", () => {
    it("filters transactions by amount range and clears the filter", () => {
      cy.getBySel("transaction-list-filter-amount-range-button").should("be.visible");

      // Filter amount range between $50 ($5.00 slider equivalent) and $500 ($50.00 slider equivalent)
      cy.setTransactionAmountRange(50, 500);

      // Verify filtered results list updates
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

      // Clear filter and verify chip resets to default status
      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount:");
    });

    it("filters transactions by date range and clears the filter", () => {
      const startDate = new Date(2020, 0, 1);
      const endDate = new Date(2020, 0, 15);

      cy.pickDateRange(startDate, endDate);
      cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");
      cy.getBySelLike("transaction-item").should("exist");

      // Clear date range filter
      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
    });
  });

  context("Feed Pagination", () => {
    it("paginates to the next page of transactions on the Public feed", () => {
      cy.getBySelLike("transaction-item").then(($items) => {
        const initialCount = $items.length;
        cy.nextTransactionFeedPage("publicTransactionFeedService", 2);
        cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
      });
    });

    it("paginates to the next page of transactions on the Contacts feed", () => {
      cy.getBySel("nav-contacts-tab").click();
      cy.getBySelLike("transaction-item").then(($items) => {
        const initialCount = $items.length;
        cy.nextTransactionFeedPage("contactsTransactionFeedService", 2);
        cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
      });
    });

    it("paginates to the next page of transactions on the Personal feed", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.getBySelLike("transaction-item").then(($items) => {
        const initialCount = $items.length;
        cy.nextTransactionFeedPage("personalTransactionFeedService", 2);
        cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
      });
    });
  });

  context("Mobile View Layout and Navigation Drawer", () => {
    beforeEach(() => {
      cy.viewport("iphone-6");
    });

    it("renders transaction feed tabs and toggleable side drawer on mobile", () => {
      cy.getBySel("sidenav-toggle").should("be.visible");
      cy.getBySel("nav-transaction-tabs").should("be.visible");

      // Verify switching feeds in mobile layout
      cy.getBySel("nav-contacts-tab").click();
      cy.location("pathname").should("equal", "/contacts");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

      // Open side drawer menu and check current user display
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-username").should("be.visible").and("contain", defaultUser);
    });
  });
});
