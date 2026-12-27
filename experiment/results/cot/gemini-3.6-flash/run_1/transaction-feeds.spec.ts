describe("Transaction Feeds", () => {
  let currentUser: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user) => {
      currentUser = user;
      cy.loginByXstate(currentUser.username);
    });
  });

  it("navigates between Public (Everyone), Contacts (Friends), and Personal (Mine) transaction feeds", () => {
    // Default view: Public feed ("Everyone")
    cy.location("pathname").should("equal", "/");
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

    // Switch to Contacts feed ("Friends")
    cy.getBySel("nav-contacts-tab").click();
    cy.location("pathname").should("equal", "/contacts");
    cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

    // Switch to Personal feed ("Mine")
    cy.getBySel("nav-personal-tab").click();
    cy.location("pathname").should("equal", "/personal");
    cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
  });

  it("renders transaction details correctly in the public feed", () => {
    cy.getBySel("nav-public-tab").click();
    cy.getBySelLike("transaction-item")
      .first()
      .within(() => {
        cy.getBySel("transaction-like-count").should("be.visible");
        cy.getBySel("transaction-comment-count").should("be.visible");
      });
  });

  it("paginates public transaction feed items", () => {
    cy.getBySel("nav-public-tab").click();
    cy.getBySelLike("transaction-item").its("length").as("initialCount");

    // Fetch page 2 using XState machine service
    cy.nextTransactionFeedPage("publicTransactionService", 2);
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
  });

  it("filters transactions by amount range and clears the filter", () => {
    cy.getBySel("nav-public-tab").click();

    // Set amount filter range ($50 to $550)
    cy.setTransactionAmountRange(50, 550);

    // Filter indicator should show updated amount text
    cy.getBySel("transaction-list-filter-amount-range-button").should("be.visible");
    cy.getBySelLike("transaction-item").should("exist");

    // Clear amount filter
    cy.getBySel("transaction-list-filter-amount-clear-button").click();
    cy.getBySel("transaction-list-filter-amount-range-button").contains("Amount: $0 - $1,000");
  });

  it("filters transactions by date range and clears the filter", () => {
    cy.getBySel("nav-public-tab").click();

    const startDate = new Date(2019, 11, 1);
    const endDate = new Date(2019, 11, 15);

    cy.pickDateRange(startDate, endDate);

    // Verify clear button appears when date filter is active
    cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");

    // Reset date filter
    cy.getBySel("transaction-list-filter-date-clear-button").click();
    cy.getBySel("transaction-list-filter-date-range-button").contains("Date: ALL");
  });

  it("supports navigation drawer and filter drawer on mobile viewport", () => {
    cy.viewport("iphone-6");

    // Toggle navigation drawer on mobile
    cy.getBySel("sidenav-toggle").click();
    cy.getBySel("sidenav-username").should("be.visible").and("contain", currentUser.username);
    cy.getBySel("sidenav-toggle").click({ force: true });

    // Open mobile date range filter drawer
    cy.getBySel("transaction-list-filter-date-range-button").click({ force: true });
    cy.getBySel("date-range-filter-drawer").should("be.visible");

    // Close mobile filter drawer
    cy.getBySel("date-range-filter-drawer-close").click();
    cy.getBySel("date-range-filter-drawer").should("not.be.visible");
  });
});
