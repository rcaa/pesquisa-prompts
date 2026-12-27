describe("Transaction Feeds", () => {
  let user: any;
  let secondUser: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "Katharina_Schulz" }).then((u) => {
      user = u;
    });
    cy.database("find", "users", { username: "Mitzi_Heller" }).then((u) => {
      secondUser = u;
    });
  });

  it("renders transaction feed tabs and allows switching between Everyone, Friends, and Mine", () => {
    cy.login(user.username, "s3cret");

    cy.location("pathname").should("eq", "/");
    cy.getBySel("nav-transaction-tabs").should("be.visible");
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    cy.getBySel("nav-contacts-tab").click();
    cy.location("pathname").should("eq", "/contacts");
    cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    cy.getBySel("nav-personal-tab").click();
    cy.location("pathname").should("eq", "/personal");
    cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    cy.getBySel("nav-public-tab").click();
    cy.location("pathname").should("eq", "/");
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
  });

  it("displays transaction details including title, description, likes, comments, and amount", () => {
    cy.login(user.username, "s3cret");

    cy.createTransaction({
      transactionType: "payment",
      amount: 4500,
      description: "Dinner and drinks",
      sender: user,
      receiver: secondUser,
    });

    cy.visit("/");
    cy.getBySelLike("transaction-item").first().as("firstTransaction");

    cy.get("@firstTransaction").within(() => {
      cy.getBySelLike("transaction-sender").should("be.visible");
      cy.getBySelLike("transaction-receiver").should("be.visible");
      cy.getBySelLike("transaction-amount").should("be.visible");
      cy.getBySel("transaction-like-count").should("be.visible");
      cy.getBySel("transaction-comment-count").should("be.visible");
      cy.contains("Dinner and drinks").should("be.visible");
    });
  });

  it("allows filtering transactions by amount range", () => {
    cy.login(user.username, "s3cret");

    cy.setTransactionAmountRange(10, 50);

    cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount:");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    cy.getBySel("transaction-list-filter-amount-clear-button").click({ force: true });
    cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount: $0 - $100");
  });

  it("allows filtering transactions by date range", () => {
    cy.login(user.username, "s3cret");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 5);
    const endDate = new Date();

    cy.pickDateRange(startDate, endDate);

    cy.getBySel("transaction-list-filter-date-range-button").should("not.contain", "Date: ALL");
    cy.getBySelLike("transaction-item").should("exist");

    cy.getBySel("transaction-list-filter-date-clear-button").click();
    cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
  });

  it("navigates to transaction detail view when a transaction item is clicked", () => {
    cy.login(user.username, "s3cret");

    cy.getBySelLike("transaction-item").first().click();
    cy.location("pathname").should("include", "/transaction/");
    cy.getBySel("transaction-detail-header").should("be.visible");
  });
});
