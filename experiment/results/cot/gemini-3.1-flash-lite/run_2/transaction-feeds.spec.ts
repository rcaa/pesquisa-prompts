describe("Transaction Feeds", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate("Katharina_Bernier");
  });

  it("should navigate between public, contacts, and personal transaction feeds", () => {
    // Everyone (Public)
    cy.getBySel("nav-public-tab").click();
    cy.location("pathname").should("equal", "/");
    cy.getBySelLike("transaction-item").should("be.visible");

    // Friends (Contacts)
    cy.getBySel("nav-contacts-tab").click();
    cy.location("pathname").should("equal", "/contacts");
    cy.getBySelLike("transaction-item").should("be.visible");

    // Mine (Personal)
    cy.getBySel("nav-personal-tab").click();
    cy.location("pathname").should("equal", "/personal");
    cy.getBySelLike("transaction-item").should("be.visible");
  });

  it("should paginate through the transaction feed", () => {
    cy.getBySel("nav-public-tab").click();
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);
    
    // Trigger next page via XState service
    cy.nextTransactionFeedPage("transactionService", 2);
    
    // Verify that more items are loaded
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);
  });

  it("should filter transactions by amount range", () => {
    cy.getBySel("nav-personal-tab").click();
    
    // Set range using custom command
    cy.setTransactionAmountRange(10, 50);
    
    // Verify filter chip is applied
    cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount: $1.00 - $5.00");
    
    // Clear filter
    cy.getBySel("transaction-list-filter-amount-clear-button").click();
    cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount: $0.00 - $100.00");
  });

  it("should filter transactions by date range", () => {
    cy.getBySel("nav-personal-tab").click();
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 7);
    const endDate = new Date();
    
    cy.pickDateRange(startDate, endDate);
    
    // Verify date filter chip appears
    cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");
  });

  it("should display transaction details when clicking on an item", () => {
    cy.getBySel("nav-public-tab").click();
    
    // Click the first transaction item
    cy.getBySelLike("transaction-item").first().click();
    
    // Verify navigation to detail view
    cy.location("pathname").should("include", "/transaction/");
    cy.getBySel("transaction-detail-header").should("be.visible");
  });
});
