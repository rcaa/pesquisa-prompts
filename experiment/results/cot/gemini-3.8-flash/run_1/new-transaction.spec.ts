import { User } from "../../../src/models";

describe("New Transaction", () => {
  const ctx: {
    authenticatedUser?: User;
    contact?: User;
  } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/transactions*").as("getTransactions");
    cy.route("GET", "/users*").as("getUsers");
    cy.route("GET", "/checkAuth").as("checkAuth");

    cy.database("filter", "users").then((users: any) => {
      ctx.authenticatedUser = users[0];
      ctx.contact = users[1];

      cy.loginByXstate(ctx.authenticatedUser!.username);
    });
  });

  it("navigates to the new transaction form, selects a user and submits a transaction payment", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("eq", "/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact!.firstName, { force: true });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.contains(`${ctx.contact!.firstName} ${ctx.contact!.lastName}`).should("be.visible");

    const amount = "35";
    const note = "Fancy dinner";

    cy.getBySel("transaction-create-amount-input").type(amount);
    cy.getBySel("transaction-create-description-input").type(note);
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction");

    cy.getBySel("alert-bar-success")
      .should("be.visible")
      .and("contain", "Transaction Submitted!");

    cy.contains(`Paid $${amount}.00 for ${note}`).should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("eq", "/");

    cy.getBySel("nav-personal-tab").click();
    cy.wait("@getTransactions");
    cy.getBySelLike("transaction-item").first().should("contain", note);
  });

  it("navigates to the new transaction form, selects a user and submits a transaction request", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("eq", "/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact!.firstName, { force: true });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.contains(`${ctx.contact!.firstName} ${ctx.contact!.lastName}`).should("be.visible");

    const amount = "95";
    const note = "Groceries";

    cy.getBySel("transaction-create-amount-input").type(amount);
    cy.getBySel("transaction-create-description-input").type(note);
    cy.getBySel("transaction-create-submit-request").click();
    cy.wait("@createTransaction");

    cy.getBySel("alert-bar-success")
      .should("be.visible")
      .and("contain", "Transaction Submitted!");

    cy.contains(`Requested $${amount}.00 for ${note}`).should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("eq", "/");
  });

  it("displays new transaction errors", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    // Submit buttons should be disabled initially
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Touch and blur amount to trigger validation
    cy.getBySel("transaction-create-amount-input").find("input").focus().blur();
    cy.get("#transaction-create-amount-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a valid amount");

    // Touch and blur description to trigger validation
    cy.getBySel("transaction-create-description-input").find("input").focus().blur();
    cy.get("#transaction-create-description-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a note");

    // Buttons remain disabled
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Entering amount clears amount error but buttons remain disabled
    cy.getBySel("transaction-create-amount-input").type("50");
    cy.get("#transaction-create-amount-input-helper-text").should("not.exist");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    // Entering description clears description error and enables buttons
    cy.getBySel("transaction-create-description-input").type("Lunch");
    cy.get("#transaction-create-description-input-helper-text").should("not.exist");
    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
    cy.getBySel("transaction-create-submit-request").should("not.be.disabled");

    // Clearing amount disables buttons and shows error again
    cy.getBySel("transaction-create-amount-input").find("input").clear();
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.get("#transaction-create-amount-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a valid amount");
  });

  it("submits a transaction payment and creates another transaction", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    const amount = "50";
    const note = "Movie night";

    cy.getBySel("transaction-create-amount-input").type(amount);
    cy.getBySel("transaction-create-description-input").type(note);
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction");

    cy.getBySel("alert-bar-success")
      .should("be.visible")
      .and("contain", "Transaction Submitted!");

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.location("pathname").should("eq", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");

    // Can proceed to select contact again
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();
    cy.getBySel("transaction-create-amount-input").should("be.visible");
    cy.getBySel("transaction-create-description-input").should("be.visible");
  });

  it("searches for a user by attribute", () => {
    cy.getBySel("nav-top-new-transaction").click();

    // First Name
    cy.getBySel("user-list-search-input").type(ctx.contact!.firstName, { force: true });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");

    // Last Name
    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.lastName, { force: true });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");

    // Username
    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.username, { force: true });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");

    // Email
    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.email, { force: true });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");

    // Phone Number
    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.phoneNumber, { force: true });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");
  });

  it("submits a transaction payment and verifies balance decreases", () => {
    cy.getBySel("sidenav-user-balance")
      .invoke("text")
      .then((initialBalanceText) => {
        const initialBalance = parseFloat(initialBalanceText.replace(/\$|,/g, ""));
        const paymentAmount = 35;

        cy.getBySel("nav-top-new-transaction").click();
        cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

        cy.getBySel("transaction-create-amount-input").type(paymentAmount.toString());
        cy.getBySel("transaction-create-description-input").type("Balance verification payment");
        cy.getBySel("transaction-create-submit-payment").click();
        cy.wait("@createTransaction");

        cy.getBySel("alert-bar-success")
          .should("be.visible")
          .and("contain", "Transaction Submitted!");

        // Reload the page to refresh authenticated user balance from backend checkAuth
        cy.reload();
        cy.wait("@checkAuth");

        cy.getBySel("sidenav-user-balance")
          .invoke("text")
          .then((newBalanceText) => {
            const newBalance = parseFloat(newBalanceText.replace(/\$|,/g, ""));
            expect(newBalance).to.be.closeTo(initialBalance - paymentAmount, 0.01);
          });
      });
  });
});
