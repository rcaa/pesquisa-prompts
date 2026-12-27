import { User } from "../../../src/models";

interface TestContext {
  user?: User;
}

describe("Transaction Feed", function () {
  const ctx: TestContext = {};

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions*").as("personalTransactions");
    cy.route("GET", "/transactions/public*").as("publicTransactions");
    cy.route("GET", "/transactions/contacts*").as("contactsTransactions");

    cy.database("find", "users").then((user: any) => {
      ctx.user = user;

      return cy.loginByXstate(ctx.user.username);
    });
  });

  describe("app layout -- mobile", function () {
    beforeEach(function () {
      cy.viewport("iphone-6");
    });

    it("toggles navigation drawer", function () {
      cy.getBySel("sidenav-drawer").should("not.be.visible");
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-drawer").should("be.visible");
      cy.get(".MuiBackdrop-root").click({ force: true });
      cy.getBySel("sidenav-drawer").should("not.be.visible");
    });

    it("opens and closes date range filter drawer on mobile", function () {
      cy.getBySel("transaction-list-filter-date-range-button").click();
      cy.getBySel("date-range-filter-drawer").should("be.visible");
      cy.getBySel("date-range-filter-drawer-close").click();
      cy.getBySel("date-range-filter-drawer").should("not.be.visible");
    });

    it("opens and closes amount range filter drawer on mobile", function () {
      cy.getBySel("transaction-list-filter-amount-range-button").click();
      cy.getBySel("amount-range-filter-drawer").should("be.visible");
      cy.getBySel("amount-range-filter-drawer-close").click();
      cy.getBySel("amount-range-filter-drawer").should("not.be.visible");
    });
  });

  describe("views transaction feeds", function () {
    it("renders and paginates everyone's transaction feed", function () {
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);

      cy.nextTransactionFeedPage("publicTransactionsService", 2);
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 10);
    });

    it("renders and paginates friends' transaction feed", function () {
      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@contactsTransactions");
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);

      cy.nextTransactionFeedPage("contactsTransactionsService", 2);
      cy.wait("@contactsTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 10);
    });

    it("renders and paginates mine transaction feed", function () {
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");
      cy.getBySel("nav-personal-tab").should("
