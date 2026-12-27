interface User {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  avatar: string;
  balance: number;
}

interface TestContext {
  sender?: User;
  receiver?: User;
}

describe("New Transaction", () => {
  const ctx: TestContext = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/checkAuth").as("checkAuth");
    cy.route("GET", "/users*").as("allUsers");
    cy.route("GET", "/users/search*").as("usersSearch");

    cy.database("filter", "users", {}).then((users: any) => {
      ctx.sender = users[0];
      ctx.receiver = users[1];

      cy.loginByXstate(
        ctx.sender.username,
        Cypress.env("defaultPassword") || "s3cret"
      );
    });
  });

  it("navigates to the new transaction screen", () => {
    cy.getBySel("nav-top-new-transaction").should("be.visible").click();

    cy.location("pathname").should("include", "/transaction/new");
    cy.contains("Select Contact").should("be.visible");
    cy.contains("Payment").should("be.visible");
    cy.contains("Complete").should("be.visible");
    cy.getBySel("user-list-search-input").should("be.visible");
    cy.getBySelLike("user-list-item").should("have.length.greaterThan", 0);
  });

  it("submits a transaction payment", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.receiver!.id}`).click();

    cy.getBySel("transaction-create-form").should("be.visible");
    cy.contains(`${ctx.receiver!.firstName} ${ctx.receiver!.lastName}`).should(
      "be.visible"
    );

    const paymentAmount = "35";
    const paymentNote = "Dinner payment";

    cy.getBySel("transaction-create-amount-input").type(paymentAmount);
    cy.getBySel("transaction-create-description-input").type(paymentNote);
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction");

    cy.getBySelLike("alert-bar")
      .should("be.visible")
      .and("contain", "Transaction Submitted!");

    cy.contains(`Paid $${paymentAmount}.00 for ${paymentNote}`).should(
      "be.visible"
    );
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should(
      "be.visible"
    );

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("equal", "/");

    cy.getBySel("nav-personal-tab").click();
    cy.getBySelLike("transaction-item")
      .first()
      .should("contain", paymentNote)
      .and("contain", ctx.receiver!.firstName);
  });

  it("submits a transaction request", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.receiver!.id}`).click();

    cy.getBySel("transaction-create-form").should("be.visible");
    cy.contains(`${ctx.receiver!.firstName} ${ctx.receiver!.lastName}`).should(
      "be.visible"
    );

    const requestAmount = "95";
    const requestNote = "Fancy dinner split";

    cy.getBySel("transaction-create-amount-input").type(requestAmount);
    cy.getBySel("transaction-create-description-input").type(requestNote);
    cy.getBySel("transaction-create-submit-request").click();

    cy.wait("@createTransaction");

    cy.getBySelLike("alert-bar")
      .should("be.visible")
      .and("contain", "Transaction Submitted!");

    cy.contains(`Requested $${requestAmount}.00 for ${requestNote}`).should(
      "be.visible"
    );
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should(
      "be.visible"
    );
  });

  it("submits a transaction payment and creates another transaction", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.receiver!.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("20");
    cy.getBySel("transaction-create-description-input").type("Morning coffee");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-create-another-transaction").click();

    cy.location("pathname").should("include", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
    cy.getBySelLike("user-list-item").should("have.length.greaterThan", 0);
  });

  it("shows error validations for invalid amount and note fields", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.receiver!.id}`).click();

    cy.getBySel("transaction-create-submit-request").should("be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("50").clear().blur();
    cy.get("#transaction-create-amount-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a valid amount");

    cy.getBySel("transaction-create-description-input")
      .type("Dinner note")
      .clear()
      .blur();
    cy.get("#transaction-create-description-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a note");

    cy.getBySel("transaction-create-submit-request").should("be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Valid Note");

    cy.getBySel("transaction-create-amount-input").should(
      "not.contain",
      "Please enter a valid amount"
    );
    cy.getBySel("transaction-create-description-input").should(
      "not.contain",
      "Please enter a note"
    );

    cy.getBySel("transaction-create-submit-request").should("be.enabled");
    cy.getBySel("transaction-create-submit-payment").should("be.enabled");
  });

  it("searches for a user by username, email, and phone number", () => {
    cy.getBySel("nav-top-new-transaction").click();

    // Search by username
    cy.getBySel("user-list-search-input").type(ctx.receiver!.username);
    cy.wait("@usersSearch");
    cy.getBySelLike("user-list-item")
      .should("have.length.at.least", 1)
      .first()
      .should("contain", ctx.receiver!.username);

    // Search by email
    cy.getBySel("user-list-search-input").clear().type(ctx.receiver!.email);
    cy.wait("@usersSearch");
    cy.getBySelLike("user-list-item")
      .should("have.length.at.least", 1)
      .first()
      .should("contain", ctx.receiver!.email);

    // Search by phone number
    cy.getBySel("user-list-search-input")
      .clear()
      .type(ctx.receiver!.phoneNumber);
    cy.wait("@usersSearch");
    cy.getBySelLike("user-list-item")
      .should("have.length.at.least", 1)
      .first()
      .should("contain", ctx.receiver!.phoneNumber);

    // Search by non-existent query
    cy.getBySel("user-list-search-input")
      .clear()
      .type("ZZZ_NonExistent_User_12345");
    cy.wait("@usersSearch");
    cy.getBySelLike("user-list-item").should("not.exist");
  });
});
