describe("Transaction Feeds", () => {
  let user: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users").then((foundUser: any) => {
      user = foundUser;
      cy.loginByApi(user.username);
    });
  });

  it("navigates between Public, Friends, and Personal transaction feed tabs", () => {
    cy.visit("/");

    // Public Feed ("Everyone") Tab
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
    cy.location("pathname").should("equal", "/");
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

    // Contacts Feed ("Friends") Tab
    cy.getBySel("nav-contacts-tab").click();
    cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
    cy.location("pathname").should("equal", "/contacts");
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

    // Personal Feed ("Mine") Tab
    cy.getBySel("nav-personal-tab").click();
    cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
    cy.location("pathname").should("equal", "/personal");
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
  });

  it("renders transaction details correctly within the feed items", () => {
    cy.visit("/");

    cy.getBySelLike("transaction-item")
      .first()
      .within(() => {
        cy.getBySel("transaction-like-count").should("be.visible");
        cy.getBySel("transaction-comment-count").should("be.visible");
      });
  });

  it("filters transaction feed by date range and allows clearing the filter", () => {
    cy.visit("/");

    const startDate = new Date(2019, 11, 1);
    const endDate = new Date(2019, 11, 15);

    cy.pickDateRange(startDate, endDate);
    cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date:");
    
    cy.getBySel("transaction-list-filter-date-clear-button").click();
    cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
  });

  it("filters transaction feed by amount range and allows clearing the filter", () => {
    cy.visit("/");

    // Set amount range slider to $50 - $550 (5 to 55 scaled internally)
    cy.setTransactionAmountRange(50, 550);
    cy.getBySel("transaction-list-filter-amount-range-text").should("contain", "$5 - $55");

    cy.getBySel("transaction-list-filter-amount-clear-button").click();
    cy.getBySel("transaction-list-filter-amount-range-text").should("contain", "$0 - $1,000");
  });

  it("fetches next page of transactions in the public feed via pagination service", () => {
    cy.visit("/");

    cy.getBySelLike("transaction-item").then(($items) => {
      const initialCount = $items.length;

      cy.nextTransactionFeedPage("publicTransactionsService", 2);
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
    });
  });

  it("opens and closes filter drawers on mobile viewport", () => {
    cy.viewport("iphone-6");
    cy.visit("/");

    // Date range filter drawer test
    cy.getBySel("transaction-list-filter-date-range-button").click();
    cy.getBySel("date-range-filter-drawer").should("be.visible");
    cy.getBySel("date-range-filter-drawer-close").click();
    cy.getBySel("date-range-filter-drawer").should("not.be.visible");

    // Amount range filter drawer test
    cy.getBySel("transaction-list-filter-amount-range-button").click();
    cy.getBySel("amount-range-filter-drawer").should("be.visible");
    cy.getBySel("amount-range-filter-drawer-close").click();
    cy.getBySel("amount-range-filter-drawer").should("not.be.visible");
  });
});
