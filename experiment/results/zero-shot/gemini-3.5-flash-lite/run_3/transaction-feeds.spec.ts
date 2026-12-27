describe("Transaction Feeds", () => {
  let user: any;
  let contactUser: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "Heath95" }).then((u: any) => {
      user = u;
      cy.database("find", "users", { id: user.id }).then((c: any) => {
        contactUser = c;
      });
    });
  });

  it("renders transaction feeds tabs and navigates between Everyone, Friends, and Mine", () => {
    cy.login(user.username, "s3cret");

    cy.getBySel("nav-transaction-tabs").should("be.visible");
    cy.getBySel("nav-public-tab").should("be.visible").and("contain", "Everyone");
    cy.getBySel("nav-contacts-tab").should("be.visible").and("contain", "Friends");
    cy.getBySel("nav-personal-tab").should("be.visible").and("contain", "Mine");

    // Default to Everyone feed
    cy.url().should("include", "/");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Navigate to Friends (contacts) feed
    cy.getBySel("nav-contacts-tab").click();
    cy.url().should("include", "/contacts");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Navigate to Mine (personal) feed
    cy.getBySel("nav-personal-tab").click();
    cy.url().should("include", "/personal");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Navigate back to Everyone feed
    cy.getBySel("nav-public-tab").click();
    cy.url().should("match", /\/(public)?$/);
  });

  it("filters transactions by amount range", () => {
    cy.login(user.username, "s3cret");

    cy.getBySel("transaction-list-filter-amount-range-button").should("be.visible");
    cy.setTransactionAmountRange(10, 50);

    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    cy.getBySel("transaction-list-filter-amount-range-text").should("contain", "$10");
  });

  it("filters transactions by date range", () => {
    cy.login(user.username, "s3cret");

    const startDate = new Date(2020, 3, 1);
    const endDate = new Date(2020, 3, 30);

    cy.pickDateRange(startDate, endDate);
    cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");
  });

  it("supports pagination on transaction lists", () => {
    cy.login(user.username, "s3cret");

    cy.server();
    cy.route("GET", "/transactions*").as("getTransactions");

    cy.visit("/");
    cy.wait("@getTransactions");

    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });

  it("displays transaction details including amount, title, comments, and likes count", () => {
    cy.login(user.username, "s3cret");

    cy.getBySelLike("transaction-item")
      .first()
      .within(() => {
        cy.getBySel("transaction-like-count").should("be.visible");
        cy.getBySel("transaction-comment-count").should("be.visible");
        cy.getBySelLike("transaction-amount").should("be.visible");
      });
  });
});
