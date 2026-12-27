describe("Bank Accounts", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");

    cy.database("find", "users").then((user: any) => {
      cy.loginByXstate(user.username);
    });
  });

  it("should render the bank accounts list", () => {
    cy.getBySel("sidenav-bankaccounts").click();

    cy.location("pathname").should("include", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item-").should("have.length.greaterThan", 0);
  });

  it("creates a new bank account", () => {
    cy.getBySel("sidenav-bankaccounts").click();

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("include", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("The Best Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("987654321");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");
    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.wait("@createBankAccount");

    cy.location("pathname").should("include", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("be.visible").and("contain", "The Best Bank");
  });

  it("should display bank account form validation errors", () => {
    cy.visit("/bankaccounts/new");

    // Bank Name validation
    cy.getBySel("bankaccount-bankName-input").focus().blur();
    cy.get("#bankaccount-bankName-input-helper-text").should("contain", "Enter a bank name");

    cy.getBySel("bankaccount-bankName-input").type("Bank").blur();
    cy.get("#bankaccount-bankName-input-helper-text").should(
      "contain",
      "Must contain at least 5 characters"
    );

    // Routing Number validation
    cy.getBySel("bankaccount-routingNumber-input").focus().blur();
    cy.get("#bankaccount-routingNumber-input-helper-text").should(
      "contain",
      "Enter a valid bank routing number"
    );

    cy.getBySel("bankaccount-routingNumber-input").type("123").blur();
    cy.get("#bankaccount-routingNumber-input-helper-text").should(
      "contain",
      "Must contain a valid routing number"
    );

    // Account Number validation
    cy.getBySel("bankaccount-accountNumber-input").focus().blur();
    cy.get("#bankaccount-accountNumber-input-helper-text").should(
      "contain",
      "Enter a valid bank account number"
    );

    cy.getBySel("bankaccount-accountNumber-input").type("123").blur();
    cy.get("#bankaccount-accountNumber-input-helper-text").should(
      "contain",
      "Must contain at least 9 digits"
    );

    cy.getBySel("bankaccount-accountNumber-input").type("4567890123").blur();
    cy.get("#bankaccount-accountNumber-input-helper-text").should(
      "contain",
      "Must contain no more than 12 digits"
    );

    // Submit button remains disabled when form is invalid
    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("soft deletes a bank account", () => {
    cy.getBySel("sidenav-bankaccounts").click();

    cy.getBySel("bankaccount-list").should("be.visible");

    cy.getBySelLike("bankaccount-list-item-")
      .filter(":not(:contains('(Deleted)'))")
      .first()
      .as("bankAccount");

    cy.get("@bankAccount").find("[data-test=bankaccount-delete]").click();

    cy.wait("@deleteBankAccount");

    cy.get("@bankAccount").should("contain", "(Deleted)");
    cy.get("@bankAccount").find("[data-test=bankaccount-delete]").should("not.exist");
  });

  it("renders an empty list when user has no bank accounts", () => {
    cy.route("GET", "/bankAccounts", { results: [] }).as("getBankAccounts");

    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Bank Accounts");
    cy.getBySel("bankaccount-list").should("not.exist");
  });
});
