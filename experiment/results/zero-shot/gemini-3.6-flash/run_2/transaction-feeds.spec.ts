describe("Transaction Feeds", () => {
  let currentUser: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      currentUser = user;
      cy.loginByXstate(currentUser.username);
    });
  });

  it("navigates between Public, Contacts, and Personal transaction feeds", () => {
    // Default route / public feed
    cy.location("pathname").should("equal", "/");
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Switch to Contacts / Friends feed
    cy.getBySel("nav-contacts-tab").click();
    cy.location("pathname").should("equal", "/contacts");
    cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("exist");

    // Switch to Personal / Mine feed
    cy.getBySel("nav-personal-tab").click();
    cy.location("pathname").should("equal", "/personal");
    cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("exist");

    // Switch back to Everyone / Public feed
    cy.getBySel("nav-public-tab").click();
    cy.location("pathname").should("equal", "/");
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
  });

  it("displays transaction details in the public feed and navigates to transaction detail view", () => {
    cy.getBySelLike("transaction-item")
      .first()
      .within(() => {
        cy.getBySel("transaction-like-count").should("be.visible");
        cy.getBySel("transaction-comment-count").should("be.visible");
      });

    cy.getBySelLike("transaction-item").first().click();

    cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
    cy.getBySel("transaction-detail-header").should("be.visible");
  });

  it("paginates through the public transaction feed", () => {
    cy.getBySelLike("transaction-item").then(($initialItems) => {
      const initialCount = $initialItems.length;
      expect(initialCount).to.be.greaterThan(0);

      cy.nextTransactionFeedPage("publicTransactionService", 2);

      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });
  });

  it("paginates through the personal transaction feed", () => {
    cy.getBySel("nav-personal-tab").click();

    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    cy.nextTransactionFeedPage("personalTransactionService", 2);
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });

  it("filters transactions by date range and clears date filter", () => {
    const startDate = new Date(2019, 0, 1);
    const endDate = new Date(2020, 11, 31);

    cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");

    cy.pickDateRange(startDate, endDate);

    cy.getBySel("transaction-list-filter-date-range-button").should("not.contain", "Date: ALL");

    cy.getBySel("transaction-list-filter-date-clear-button").click();
    cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
  });

  it("filters transactions by amount range and clears amount filter", () => {
    cy.getBySel("transaction-list-filter-amount-range-button").should("be.visible");

    cy.setTransactionAmountRange(200, 800);

    cy.getBySel("transaction-list-filter-amount-range-button").click();
    cy.getBySel("transaction-list-filter-amount-range-text").should(
      "contain",
      "Amount Range: $20 - $80"
    );

    cy.getBySel("transaction-list-filter-amount-clear-button").click();
    cy.getBySel("transaction-list-filter-amount-range-text").should(
      "contain",
      "Amount Range: $0 - $100"
    );
  });

  it("opens date and amount range filter drawers on mobile viewport", () => {
    cy.viewport(375, 812);

    // Open Mobile Date Filter Drawer
    cy.getBySel("transaction-list-filter-date-range-button").click({ force: true });
    cy.getBySel("date-range-filter-drawer").should("be.visible");
    cy.getBySel("date-range-filter-drawer-close").click();
    cy.getBySel("date-range-filter-drawer").should("not.be.visible");

    // Open Mobile Amount Filter Drawer
    cy.getBySel("transaction-list-filter-amount-range-button").click({ force: true });
    cy.getBySel("amount-range-filter-drawer").should("be.visible");
    cy.getBySel("amount-range-filter-drawer-close").click();
    cy.getBySel("amount-range-filter-drawer").should("not.be.visible");
  });
});
